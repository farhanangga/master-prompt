// Package user menangani profil dan follow.
package user

import (
	"context"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5/pgxpool"

	"master-prompt/backend/internal/auth"
	"master-prompt/backend/internal/httpx"
	"master-prompt/backend/internal/upload"
)

type Handler struct {
	DB  *pgxpool.Pool
	Dir string // folder upload
}

type Profile struct {
	ID          int64  `json:"id"`
	Name        string `json:"name"`
	Username    string `json:"username"`
	Bio         string `json:"bio"`
	Location    string `json:"location"`
	Website     string `json:"website"`
	Photo       string `json:"photo"`
	Joined      string `json:"joined"`
	Email       string `json:"email,omitempty"`
	ShowSaved   bool   `json:"showSaved"`
	ShowLiked   bool   `json:"showLiked"`
	Followers   int    `json:"followers"`
	Following   int    `json:"following"`
	IsFollowing bool   `json:"isFollowing"`
}

func (h Handler) send(w http.ResponseWriter, r *http.Request, where string, value any, own bool) {
	var p Profile
	var email string
	var joined time.Time
	err := h.DB.QueryRow(r.Context(), `SELECT id,name,username,bio,location,website,photo,created_at,email,show_saved,show_liked,
		(SELECT count(*) FROM follows WHERE following_id=u.id),
		(SELECT count(*) FROM follows WHERE follower_id=u.id),
		EXISTS(SELECT 1 FROM follows WHERE follower_id=$2 AND following_id=u.id)
		FROM users u WHERE `+where+`=$1`, value, auth.UserID(r)).Scan(&p.ID, &p.Name, &p.Username, &p.Bio, &p.Location, &p.Website, &p.Photo,
		&joined, &email, &p.ShowSaved, &p.ShowLiked, &p.Followers, &p.Following, &p.IsFollowing)
	if err != nil {
		httpx.Error(w, 404, "User not found.")
		return
	}
	p.Joined = joined.Format("January 2006")
	if own { // email hanya untuk pemiliknya
		p.Email = email
	}
	httpx.JSON(w, 200, p)
}

func (h Handler) Me(w http.ResponseWriter, r *http.Request) {
	h.send(w, r, "u.id", auth.UserID(r), true)
}

func (h Handler) Get(w http.ResponseWriter, r *http.Request) {
	h.send(w, r, "u.username", strings.ToLower(r.PathValue("username")), false)
}

// UpdateMe hanya mengubah field yang dikirim.
func (h Handler) UpdateMe(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Name, Username, Bio, Location, Website, Photo *string
		ShowSaved, ShowLiked                          *bool
	}
	if !httpx.Decode(w, r, &in) {
		return
	}
	var old string
	if err := h.DB.QueryRow(r.Context(), `SELECT photo FROM users WHERE id=$1`, auth.UserID(r)).Scan(&old); err != nil {
		httpx.Fail(w, err)
		return
	}
	long := func(s *string, n int) bool { return s != nil && utf8.RuneCountInString(*s) > n }
	switch {
	case in.Name != nil && strings.TrimSpace(*in.Name) == "", long(in.Name, 60), long(in.Bio, 160), long(in.Location, 80), long(in.Website, 200):
		httpx.Error(w, 400, "Check the length of your profile fields.")
		return
	case in.Username != nil && !auth.ValidUsername(*in.Username):
		httpx.Error(w, 400, "This username is not available.")
		return
	case in.Photo != nil && *in.Photo != "" && *in.Photo != old && !upload.NewUpload(h.Dir, *in.Photo):
		httpx.Error(w, 400, "Upload the photo first.")
		return
	}
	_, err := h.DB.Exec(r.Context(), `UPDATE users SET name=COALESCE($2,name), username=COALESCE($3,username), bio=COALESCE($4,bio),
		location=COALESCE($5,location), website=COALESCE($6,website), photo=COALESCE($7,photo),
		show_saved=COALESCE($8,show_saved), show_liked=COALESCE($9,show_liked) WHERE id=$1`,
		auth.UserID(r), in.Name, in.Username, in.Bio, in.Location, in.Website, in.Photo, in.ShowSaved, in.ShowLiked)
	if httpx.Unique(err) {
		httpx.Error(w, 409, "This username is not available.")
		return
	}
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	if err := h.namePhoto(r.Context(), auth.UserID(r), old); err != nil {
		httpx.Fail(w, err)
		return
	}
	h.Me(w, r)
}

// namePhoto memberi foto profil nama {idUser}-{username}.jpg, termasuk saat username berubah.
func (h Handler) namePhoto(ctx context.Context, id int64, old string) error {
	var username, photo string
	if err := h.DB.QueryRow(ctx, `SELECT username,photo FROM users WHERE id=$1`, id).Scan(&username, &photo); err != nil {
		return err
	}
	if photo == "" {
		upload.Remove(h.Dir, old)
		return nil
	}
	next, cleanup, err := upload.Place(h.Dir, photo, old, "profiles", upload.Name(id, username))
	if err != nil {
		return err
	}
	if _, err := h.DB.Exec(ctx, `UPDATE users SET photo=$2 WHERE id=$1`, id, next); err != nil {
		return err
	}
	cleanup()
	return nil
}

// Follow: PUT mengikuti, DELETE berhenti mengikuti.
func (h Handler) Follow(w http.ResponseWriter, r *http.Request) {
	sql := `INSERT INTO follows SELECT $1,id FROM users WHERE username=$2 AND id<>$1 ON CONFLICT DO NOTHING`
	if r.Method == http.MethodDelete {
		sql = `DELETE FROM follows WHERE follower_id=$1 AND following_id=(SELECT id FROM users WHERE username=$2)`
	}
	if _, err := h.DB.Exec(r.Context(), sql, auth.UserID(r), strings.ToLower(r.PathValue("username"))); err != nil {
		httpx.Fail(w, err)
		return
	}
	w.WriteHeader(204)
}

// People mengembalikan daftar followers atau following.
func (h Handler) People(followers bool) http.HandlerFunc {
	mine, other := "follower_id", "following_id"
	if followers {
		mine, other = other, mine
	}
	sql := `SELECT u.name,u.username,u.photo FROM follows f JOIN users u ON u.id=f.` + other + `
		WHERE f.` + mine + `=(SELECT id FROM users WHERE username=$1) ORDER BY u.username LIMIT 50 OFFSET GREATEST($2::int,0)`
	return func(w http.ResponseWriter, r *http.Request) {
		offset := r.URL.Query().Get("offset")
		if offset == "" {
			offset = "0"
		}
		rows, err := h.DB.Query(r.Context(), sql, strings.ToLower(r.PathValue("username")), offset)
		if err != nil {
			httpx.Error(w, 400, "Invalid request.")
			return
		}
		defer rows.Close()
		out := []map[string]string{}
		for rows.Next() {
			var name, username, photo string
			if err := rows.Scan(&name, &username, &photo); err != nil {
				httpx.Fail(w, err)
				return
			}
			out = append(out, map[string]string{"name": name, "username": username, "photo": photo})
		}
		if err := rows.Err(); err != nil {
			httpx.Error(w, 400, "Invalid request.")
			return
		}
		httpx.JSON(w, 200, out)
	}
}
