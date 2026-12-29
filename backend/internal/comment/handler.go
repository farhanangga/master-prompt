// Package comment menangani komentar dan balasan.
package comment

import (
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5/pgxpool"

	"master-prompt/backend/internal/auth"
	"master-prompt/backend/internal/httpx"
)

type Handler struct{ DB *pgxpool.Pool }

// Comment mengikuti interface Comment di frontend.
type Comment struct {
	ID      string `json:"id"`
	Post    int64  `json:"post"`
	Parent  string `json:"parent,omitempty"`
	By      string `json:"by"`
	Text    string `json:"text"`
	Created int64  `json:"created"`
}

// visible: post ada dan boleh dilihat pengguna ini
func (h Handler) visible(r *http.Request, post int64) bool {
	var ok bool
	err := h.DB.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM posts WHERE id=$1 AND (archived=FALSE OR user_id=$2))`, post, auth.UserID(r)).Scan(&ok)
	return err == nil && ok
}

func (h Handler) List(w http.ResponseWriter, r *http.Request) {
	post, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if !h.visible(r, post) {
		httpx.Error(w, 404, "Post not found.")
		return
	}
	rows, err := h.DB.Query(r.Context(), `SELECT c.id,c.parent_id,u.username,c.body,c.created_at FROM comments c
		JOIN users u ON u.id=c.user_id WHERE c.post_id=$1 ORDER BY c.created_at,c.id`, post)
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	defer rows.Close()
	out := []Comment{}
	for rows.Next() {
		var id int64
		var parent *int64
		var username string
		var created time.Time
		c := Comment{Post: post}
		if err := rows.Scan(&id, &parent, &username, &c.Text, &created); err != nil {
			httpx.Fail(w, err)
			return
		}
		c.ID, c.By, c.Created = strconv.FormatInt(id, 10), httpx.Title(username), created.UnixMilli()
		if parent != nil {
			c.Parent = strconv.FormatInt(*parent, 10)
		}
		out = append(out, c)
	}
	if err := rows.Err(); err != nil {
		httpx.Fail(w, err)
		return
	}
	httpx.JSON(w, 200, out)
}

func (h Handler) Create(w http.ResponseWriter, r *http.Request) {
	post, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	var in struct{ Text, Parent string }
	if !httpx.Decode(w, r, &in) {
		return
	}
	text := strings.TrimSpace(in.Text)
	if text == "" || utf8.RuneCountInString(text) > 1000 {
		httpx.Error(w, 400, "Write a comment of up to 1000 characters.")
		return
	}
	if !h.visible(r, post) {
		httpx.Error(w, 404, "Post not found.")
		return
	}
	var parent *int64
	if in.Parent != "" {
		id, _ := strconv.ParseInt(in.Parent, 10, 64)
		var ok bool
		if err := h.DB.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM comments WHERE id=$1 AND post_id=$2)`, id, post).Scan(&ok); err != nil || !ok {
			httpx.Error(w, 400, "The comment you are replying to was not found.")
			return
		}
		parent = &id
	}
	var id int64
	var username string
	var created time.Time
	err := h.DB.QueryRow(r.Context(), `INSERT INTO comments (post_id,parent_id,user_id,body) VALUES ($1,$2,$3,$4)
		RETURNING id,created_at,(SELECT username FROM users WHERE id=$3)`, post, parent, auth.UserID(r), text).Scan(&id, &created, &username)
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	httpx.JSON(w, 201, Comment{ID: strconv.FormatInt(id, 10), Post: post, Parent: in.Parent, By: httpx.Title(username), Text: text, Created: created.UnixMilli()})
}

// Delete menghapus komentar sendiri beserta balasannya.
func (h Handler) Delete(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	tag, err := h.DB.Exec(r.Context(), `DELETE FROM comments WHERE id=$1 AND user_id=$2`, id, auth.UserID(r))
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	if tag.RowsAffected() == 0 {
		httpx.Error(w, 404, "Comment not found.")
		return
	}
	w.WriteHeader(204)
}
