// Package auth menangani daftar, masuk, sesi, dan kode verifikasi.
package auth

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"fmt"
	"math/big"
	"net/http"
	"regexp"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"

	"master-prompt/backend/internal/httpx"
	"master-prompt/backend/internal/mailer"
)

type Handler struct {
	DB     *pgxpool.Pool
	Mail   mailer.Mailer
	Secure bool
}

var (
	emailRe    = regexp.MustCompile(`^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$`)
	usernameRe = regexp.MustCompile(`^[a-z0-9_]{3,20}$`)
	reserved   = []string{"dashboard", "create", "edit", "profile", "settings", "search", "results", "about", "signin", "signup", "forgot-password", "raka", "nadia", "bimo", "sinta", "dewi", "arif", "putri", "yoga", "maya", "fajar"}
)

func ValidUsername(u string) bool { return usernameRe.MatchString(u) && !slices.Contains(reserved, u) }

func validPassword(p, username string) bool {
	var lower, upper, digit, symbol bool
	for _, c := range p {
		switch {
		case c >= 'a' && c <= 'z':
			lower = true
		case c >= 'A' && c <= 'Z':
			upper = true
		case c >= '0' && c <= '9':
			digit = true
		case !unicode.IsSpace(c):
			symbol = true
		}
	}
	// bcrypt hanya menerima sampai 72 byte
	return utf8.RuneCountInString(p) >= 8 && len(p) <= 72 && lower && upper && digit && symbol &&
		!strings.Contains(strings.ToLower(p), username)
}

const weak = "Use at least 8 characters with upper and lowercase letters, a number and a symbol, without your username."

func normalize(email string) string { return strings.ToLower(strings.TrimSpace(email)) }

func (h *Handler) exists(ctx context.Context, email string) (bool, error) {
	var ok bool
	err := h.DB.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM users WHERE email=$1)`, email).Scan(&ok)
	return ok, err
}

// SendCode: purpose = signup | reset | change_email
func (h *Handler) SendCode(w http.ResponseWriter, r *http.Request) {
	var in struct{ Email, Purpose string }
	if !httpx.Decode(w, r, &in) {
		return
	}
	email := normalize(in.Email)
	if !emailRe.MatchString(email) || !slices.Contains([]string{"signup", "reset", "change_email"}, in.Purpose) {
		httpx.Error(w, 400, "Enter a valid email.")
		return
	}
	taken, err := h.exists(r.Context(), email)
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	if taken && in.Purpose != "reset" {
		httpx.Error(w, 409, "This email already has an account.")
		return
	}
	// reset untuk email tak terdaftar: jawab sama supaya akun tidak bisa ditebak
	if in.Purpose == "reset" && !taken {
		httpx.JSON(w, 200, map[string]int{"wait": 60})
		return
	}
	n, err := rand.Int(rand.Reader, big.NewInt(1_000_000))
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	code := fmt.Sprintf("%06d", n.Int64())
	tag, err := h.DB.Exec(r.Context(), `INSERT INTO codes (email,purpose,code_hash,expires_at) VALUES ($1,$2,$3,now()+interval '10 minutes')
		ON CONFLICT (email,purpose) DO UPDATE SET code_hash=$3, attempts=0, sent_at=now(), expires_at=now()+interval '10 minutes'
		WHERE codes.sent_at < now()-interval '60 seconds'`, email, in.Purpose, hash(code))
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	if tag.RowsAffected() > 0 {
		if err := h.Mail.SendCode(email, code, in.Purpose); err != nil {
			httpx.Fail(w, err)
			return
		}
	}
	httpx.JSON(w, 200, map[string]int{"wait": 60})
}

// checkCode membatasi 5 percobaan; kode yang benar langsung dihapus.
func (h *Handler) checkCode(w http.ResponseWriter, r *http.Request, email, purpose, code string) bool {
	var want string
	err := h.DB.QueryRow(r.Context(), `UPDATE codes SET attempts=attempts+1
		WHERE email=$1 AND purpose=$2 AND attempts<5 AND expires_at>now() RETURNING code_hash`, email, purpose).Scan(&want)
	if err != nil || subtle.ConstantTimeCompare([]byte(want), []byte(hash(code))) != 1 {
		httpx.Error(w, 400, "That code is not correct or has expired.")
		return false
	}
	tag, err := h.DB.Exec(r.Context(), `DELETE FROM codes WHERE email=$1 AND purpose=$2 AND code_hash=$3`, email, purpose, want)
	if err != nil || tag.RowsAffected() == 0 {
		httpx.Error(w, 400, "That code has already been used.")
		return false
	}
	return true
}

func (h *Handler) Register(w http.ResponseWriter, r *http.Request) {
	var in struct{ Email, Password, Name, Username, Code string }
	if !httpx.Decode(w, r, &in) {
		return
	}
	email, name := normalize(in.Email), strings.TrimSpace(in.Name)
	switch {
	case name == "" || utf8.RuneCountInString(name) > 60:
		httpx.Error(w, 400, "Enter your name (up to 60 characters).")
		return
	case !ValidUsername(in.Username):
		httpx.Error(w, 400, "This username is not available.")
		return
	case !validPassword(in.Password, in.Username):
		httpx.Error(w, 400, weak)
		return
	}
	var taken bool
	if err := h.DB.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM users WHERE username=$1 OR email=$2)`, in.Username, email).Scan(&taken); err != nil {
		httpx.Fail(w, err)
		return
	}
	if taken {
		httpx.Error(w, 409, "The username or email is already taken.")
		return
	}
	if !h.checkCode(w, r, email, "signup", in.Code) {
		return
	}
	pw, err := bcrypt.GenerateFromPassword([]byte(in.Password), bcrypt.DefaultCost)
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	var id int64
	err = h.DB.QueryRow(r.Context(), `INSERT INTO users (email,password_hash,name,username) VALUES ($1,$2,$3,$4) RETURNING id`, email, string(pw), name, in.Username).Scan(&id)
	if httpx.Unique(err) {
		httpx.Error(w, 409, "The username or email is already taken.")
		return
	}
	if err == nil {
		err = h.start(w, r, id)
	}
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	httpx.JSON(w, 201, map[string]bool{"ok": true})
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	var in struct{ Email, Password string }
	if !httpx.Decode(w, r, &in) {
		return
	}
	var id int64
	var pw string
	err := h.DB.QueryRow(r.Context(), `SELECT id,password_hash FROM users WHERE email=$1`, normalize(in.Email)).Scan(&id, &pw)
	if err != nil || bcrypt.CompareHashAndPassword([]byte(pw), []byte(in.Password)) != nil {
		httpx.Error(w, 401, "Email or password is incorrect.")
		return
	}
	if err := h.start(w, r, id); err != nil {
		httpx.Fail(w, err)
		return
	}
	httpx.JSON(w, 200, map[string]bool{"ok": true})
}

func (h *Handler) Logout(w http.ResponseWriter, r *http.Request) {
	if c, err := r.Cookie(cookieName); err == nil {
		if _, err := h.DB.Exec(r.Context(), `DELETE FROM sessions WHERE token_hash=$1`, hash(c.Value)); err != nil {
			httpx.Fail(w, err)
			return
		}
	}
	h.cookie(w, "", -1)
	w.WriteHeader(204)
}

func (h *Handler) ResetPassword(w http.ResponseWriter, r *http.Request) {
	var in struct{ Email, Password, Code string }
	if !httpx.Decode(w, r, &in) {
		return
	}
	email := normalize(in.Email)
	var id int64
	var username string
	if err := h.DB.QueryRow(r.Context(), `SELECT id,username FROM users WHERE email=$1`, email).Scan(&id, &username); err != nil {
		httpx.Error(w, 400, "That code is not correct or has expired.")
		return
	}
	if !validPassword(in.Password, username) {
		httpx.Error(w, 400, weak)
		return
	}
	if !h.checkCode(w, r, email, "reset", in.Code) {
		return
	}
	pw, err := bcrypt.GenerateFromPassword([]byte(in.Password), bcrypt.DefaultCost)
	if err == nil {
		_, err = h.DB.Exec(r.Context(), `UPDATE users SET password_hash=$1 WHERE id=$2`, string(pw), id)
	}
	if err == nil { // keluarkan semua sesi lama
		_, err = h.DB.Exec(r.Context(), `DELETE FROM sessions WHERE user_id=$1`, id)
	}
	if err == nil {
		err = h.start(w, r, id)
	}
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	httpx.JSON(w, 200, map[string]bool{"ok": true})
}

func (h *Handler) ChangeEmail(w http.ResponseWriter, r *http.Request) {
	var in struct{ Email, Password, Code string }
	if !httpx.Decode(w, r, &in) {
		return
	}
	var pw string
	if err := h.DB.QueryRow(r.Context(), `SELECT password_hash FROM users WHERE id=$1`, UserID(r)).Scan(&pw); err != nil {
		httpx.Fail(w, err)
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(pw), []byte(in.Password)) != nil {
		httpx.Error(w, 403, "Password is incorrect.")
		return
	}
	email := normalize(in.Email)
	if !h.checkCode(w, r, email, "change_email", in.Code) {
		return
	}
	_, err := h.DB.Exec(r.Context(), `UPDATE users SET email=$1 WHERE id=$2`, email, UserID(r))
	if httpx.Unique(err) {
		httpx.Error(w, 409, "This email already has an account.")
		return
	}
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	httpx.JSON(w, 200, map[string]bool{"ok": true})
}

// ChangePassword mengganti password pengguna yang sedang masuk.
func (h *Handler) ChangePassword(w http.ResponseWriter, r *http.Request) {
	var in struct{ Current, Password string }
	if !httpx.Decode(w, r, &in) {
		return
	}
	id := UserID(r)
	var old, username string
	if err := h.DB.QueryRow(r.Context(), `SELECT password_hash,username FROM users WHERE id=$1`, id).Scan(&old, &username); err != nil {
		httpx.Fail(w, err)
		return
	}
	switch {
	case bcrypt.CompareHashAndPassword([]byte(old), []byte(in.Current)) != nil:
		httpx.Error(w, 403, "Current password is incorrect.")
		return
	case !validPassword(in.Password, username):
		httpx.Error(w, 400, weak)
		return
	case in.Password == in.Current:
		httpx.Error(w, 400, "Choose a password different from your current one.")
		return
	}
	pw, err := bcrypt.GenerateFromPassword([]byte(in.Password), bcrypt.DefaultCost)
	if err == nil {
		_, err = h.DB.Exec(r.Context(), `UPDATE users SET password_hash=$1 WHERE id=$2`, string(pw), id)
	}
	if err == nil { // keluarkan perangkat lain; perangkat ini diberi sesi baru
		_, err = h.DB.Exec(r.Context(), `DELETE FROM sessions WHERE user_id=$1`, id)
	}
	if err == nil {
		err = h.start(w, r, id)
	}
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	httpx.JSON(w, 200, map[string]bool{"ok": true})
}
