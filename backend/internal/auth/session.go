package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"time"

	"master-prompt/backend/internal/httpx"
)

const cookieName = "mp_session"
const lifetime = 30 * 24 * time.Hour

type key struct{}

// UserID mengembalikan 0 untuk tamu.
func UserID(r *http.Request) int64 {
	id, _ := r.Context().Value(key{}).(int64)
	return id
}

func hash(s string) string {
	h := sha256.Sum256([]byte(s))
	return hex.EncodeToString(h[:])
}

// Load membaca cookie sesi dan menyimpan ID pengguna di context.
func (h *Handler) Load(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if c, err := r.Cookie(cookieName); err == nil {
			var id int64
			if h.DB.QueryRow(r.Context(), `SELECT user_id FROM sessions WHERE token_hash=$1 AND expires_at>now()`, hash(c.Value)).Scan(&id) == nil {
				r = r.WithContext(context.WithValue(r.Context(), key{}, id))
			}
		}
		next.ServeHTTP(w, r)
	})
}

// Required menolak tamu.
func Required(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if UserID(r) == 0 {
			httpx.Error(w, http.StatusUnauthorized, "Sign in first.")
			return
		}
		next(w, r)
	}
}

func (h *Handler) start(w http.ResponseWriter, r *http.Request, userID int64) error {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return err
	}
	token := hex.EncodeToString(b)
	if _, err := h.DB.Exec(r.Context(), `INSERT INTO sessions VALUES ($1,$2,$3)`, hash(token), userID, time.Now().Add(lifetime)); err != nil {
		return err
	}
	h.cookie(w, token, int(lifetime.Seconds()))
	return nil
}

func (h *Handler) cookie(w http.ResponseWriter, value string, maxAge int) {
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: value, Path: "/", MaxAge: maxAge, HttpOnly: true, Secure: h.Secure, SameSite: http.SameSiteLaxMode})
}
