// Package post menangani prompt, like, save, dan view.
package post

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"master-prompt/backend/internal/auth"
	"master-prompt/backend/internal/httpx"
	"master-prompt/backend/internal/upload"
)

type Handler struct {
	DB  *pgxpool.Pool
	Dir string // folder upload
}

// Post mengikuti interface Prompt di frontend.
type Post struct {
	ID          int64           `json:"id"`
	Title       string          `json:"title"`
	Description string          `json:"description"`
	Text        string          `json:"text"`
	Category    string          `json:"category"`
	Language    string          `json:"language"`
	Tools       []string        `json:"tools"`
	Tags        []string        `json:"tags"`
	Image       string          `json:"image"`
	View        json.RawMessage `json:"view"`
	Author      string          `json:"author"`
	AuthorPhoto string          `json:"authorPhoto"`
	Views       string          `json:"views"`
	Likes       int             `json:"likes"`
	Liked       bool            `json:"liked"`
	Saved       bool            `json:"saved"`
	Mine        bool            `json:"mine"`
	Archived    bool            `json:"archived"`
	Created     int64           `json:"created"`
	Days        int             `json:"days"`
}

// $1 selalu ID pengguna yang sedang melihat (0 = tamu)
const selectPost = `SELECT p.id,p.title,p.description,p.body,p.category,p.language,p.tools,p.tags,p.image,p.card_view,
 u.username,u.photo,p.views,(SELECT count(*) FROM likes l WHERE l.post_id=p.id) AS like_count,
 EXISTS(SELECT 1 FROM likes l WHERE l.post_id=p.id AND l.user_id=$1),
 EXISTS(SELECT 1 FROM saves s WHERE s.post_id=p.id AND s.user_id=$1),
 p.user_id=$1,p.archived,p.created_at
 FROM posts p JOIN users u ON u.id=p.user_id `

func scan(row pgx.Row) (Post, error) {
	var p Post
	var username string
	var views int64
	var created time.Time
	err := row.Scan(&p.ID, &p.Title, &p.Description, &p.Text, &p.Category, &p.Language, &p.Tools, &p.Tags, &p.Image, &p.View,
		&username, &p.AuthorPhoto, &views, &p.Likes, &p.Liked, &p.Saved, &p.Mine, &p.Archived, &created)
	p.Author, p.Views = httpx.Title(username), strconv.FormatInt(views, 10)
	p.Created, p.Days = created.UnixMilli(), int(time.Since(created).Hours()/24)
	return p, err
}

// List: ?q= &category= &tool= &language= &author= &list=liked|saved|archived &sort=popular &limit= &offset=
func (h Handler) List(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	me := auth.UserID(r)
	args := []any{me}
	arg := func(v any) string { args = append(args, v); return "$" + strconv.Itoa(len(args)) }
	list, author := q.Get("list"), strings.ToLower(q.Get("author"))
	where := []string{"p.archived=FALSE"}

	switch list {
	case "archived":
		where = []string{"p.archived=TRUE", "p.user_id=$1"}
	case "liked", "saved":
		// daftar milik orang lain hanya terlihat kalau pemiliknya mengizinkan
		var id int64
		var showSaved, showLiked bool
		err := h.DB.QueryRow(r.Context(), `SELECT id,show_saved,show_liked FROM users WHERE username=$1 OR ($1='' AND id=$2)`, author, me).Scan(&id, &showSaved, &showLiked)
		if err != nil {
			httpx.Error(w, 404, "User not found.")
			return
		}
		if id != me && !(list == "liked" && showLiked || list == "saved" && showSaved) {
			httpx.Error(w, 403, "This list is private.")
			return
		}
		table := map[string]string{"liked": "likes", "saved": "saves"}[list]
		where = append(where, "EXISTS(SELECT 1 FROM "+table+" x WHERE x.post_id=p.id AND x.user_id="+arg(id)+")")
		author = ""
	}
	if author != "" {
		where = append(where, "u.username="+arg(author))
	}
	if v := q.Get("category"); v != "" && v != "All" {
		where = append(where, "p.category="+arg(v))
	}
	if v := q.Get("language"); v != "" {
		where = append(where, "p.language="+arg(v))
	}
	if v := q.Get("tool"); v != "" {
		where = append(where, arg(v)+"=ANY(p.tools)")
	}
	if v := strings.TrimSpace(q.Get("q")); v != "" {
		a := arg(strings.ToLower(v))
		where = append(where, "strpos(lower(p.title||' '||p.description||' '||p.body||' '||array_to_string(p.tags,' ')),"+a+")>0")
	}
	limit, _ := strconv.Atoi(q.Get("limit"))
	if limit < 1 || limit > 50 {
		limit = 20
	}
	offset, _ := strconv.Atoi(q.Get("offset"))
	order := "p.created_at DESC, p.id DESC"
	if q.Get("sort") == "popular" {
		order = "like_count DESC, p.views DESC, p.id DESC"
	}
	// $1 harus selalu terpakai dan bertipe jelas
	sql := selectPost + "WHERE $1::bigint IS NOT NULL AND " + strings.Join(where, " AND ") + " ORDER BY " + order +
		" LIMIT " + arg(limit) + " OFFSET " + arg(max(offset, 0))
	rows, err := h.DB.Query(r.Context(), sql, args...)
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	defer rows.Close()
	out := []Post{}
	for rows.Next() {
		p, err := scan(rows)
		if err != nil {
			httpx.Fail(w, err)
			return
		}
		out = append(out, p)
	}
	if err := rows.Err(); err != nil {
		httpx.Fail(w, err)
		return
	}
	httpx.JSON(w, 200, out)
}

func (h Handler) send(w http.ResponseWriter, r *http.Request, id int64, status int) {
	p, err := scan(h.DB.QueryRow(r.Context(), selectPost+"WHERE p.id=$2 AND (p.archived=FALSE OR p.user_id=$1)", auth.UserID(r), id))
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.Error(w, 404, "Post not found.")
		return
	}
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	httpx.JSON(w, status, p)
}

func pathID(r *http.Request) int64 {
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	return id
}

func (h Handler) Get(w http.ResponseWriter, r *http.Request) { h.send(w, r, pathID(r), 200) }

type input struct {
	Title, Description, Text, Category, Language, Image string
	Tools, Tags                                         []string
	View                                                struct {
		Fit  string   `json:"fit"`
		X    float64  `json:"x"`
		Y    float64  `json:"y"`
		Zoom *float64 `json:"zoom,omitempty"`
	}
}

var (
	categories = []string{"Image", "Coding", "Marketing", "Writing", "Video", "Other"}
	languages  = []string{"English", "Indonesian"}
	tools      = []string{"ChatGPT", "Claude", "Gemini"}
)

func length(s string) int { return utf8.RuneCountInString(s) }

func read(w http.ResponseWriter, r *http.Request) (input, []byte, bool) {
	var in input
	if !httpx.Decode(w, r, &in) {
		return in, nil, false
	}
	in.Title, in.Text, in.Description = strings.TrimSpace(in.Title), strings.TrimSpace(in.Text), strings.TrimSpace(in.Description)
	if in.Tags == nil {
		in.Tags = []string{}
	}
	if in.View.Fit == "" {
		in.View.Fit, in.View.X, in.View.Y = "cover", 50, 50
	}
	ok := in.Title != "" && length(in.Title) <= 80 && length(in.Description) <= 300 && in.Text != "" && length(in.Text) <= 4000 &&
		slices.Contains(categories, in.Category) && slices.Contains(languages, in.Language) && in.Image != "" &&
		len(in.Tools) > 0 && len(in.Tools) <= len(tools) && len(in.Tags) <= 5 && (in.View.Fit == "cover" || in.View.Fit == "contain")
	for _, t := range in.Tools {
		ok = ok && slices.Contains(tools, t)
	}
	for _, t := range in.Tags {
		ok = ok && t != "" && length(t) <= 24
	}
	if !ok {
		httpx.Error(w, 400, "Check the title, prompt, image and options.")
		return in, nil, false
	}
	view, _ := json.Marshal(in.View)
	return in, view, true
}

func (h Handler) Create(w http.ResponseWriter, r *http.Request) {
	in, view, ok := read(w, r)
	if !ok {
		return
	}
	if !upload.NewUpload(h.Dir, in.Image) {
		httpx.Error(w, 400, "Upload the image first.")
		return
	}
	var id int64
	err := h.DB.QueryRow(r.Context(), `INSERT INTO posts (user_id,title,description,body,category,language,tools,tags,image,card_view)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
		auth.UserID(r), in.Title, in.Description, in.Text, in.Category, in.Language, in.Tools, in.Tags, in.Image, string(view)).Scan(&id)
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	if err := h.name(r.Context(), id, in.Image, "", in.Title); err != nil {
		httpx.Fail(w, err)
		return
	}
	h.send(w, r, id, 201)
}

func (h Handler) Update(w http.ResponseWriter, r *http.Request) {
	in, view, ok := read(w, r)
	if !ok {
		return
	}
	var old string
	err := h.DB.QueryRow(r.Context(), `SELECT image FROM posts WHERE id=$1 AND user_id=$2`, pathID(r), auth.UserID(r)).Scan(&old)
	if errors.Is(err, pgx.ErrNoRows) {
		httpx.Error(w, 404, "Post not found.")
		return
	}
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	// gambar tidak bisa dikosongkan: tetap yang lama, atau diganti unggahan baru
	if in.Image != old && !upload.NewUpload(h.Dir, in.Image) {
		httpx.Error(w, 400, "Upload the image first.")
		return
	}
	tag, err := h.DB.Exec(r.Context(), `UPDATE posts SET title=$3,description=$4,body=$5,category=$6,language=$7,tools=$8,tags=$9,image=$10,card_view=$11
		WHERE id=$1 AND user_id=$2`,
		pathID(r), auth.UserID(r), in.Title, in.Description, in.Text, in.Category, in.Language, in.Tools, in.Tags, in.Image, string(view))
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	if tag.RowsAffected() == 0 {
		httpx.Error(w, 404, "Post not found.")
		return
	}
	if err := h.name(r.Context(), pathID(r), in.Image, old, in.Title); err != nil {
		httpx.Fail(w, err)
		return
	}
	h.send(w, r, pathID(r), 200)
}

// name memberi file gambar nama {idPost}-{judul}.jpg.
func (h Handler) name(ctx context.Context, id int64, url, old, title string) error {
	image, cleanup, err := upload.Place(h.Dir, url, old, "posts", upload.Name(id, title))
	if err != nil {
		return err
	}
	if _, err := h.DB.Exec(ctx, `UPDATE posts SET image=$2 WHERE id=$1`, id, image); err != nil {
		return err
	}
	cleanup()
	return nil
}

func (h Handler) exec(w http.ResponseWriter, r *http.Request, mustAffect bool, sql string, args ...any) {
	tag, err := h.DB.Exec(r.Context(), sql, args...)
	if err != nil {
		httpx.Fail(w, err)
		return
	}
	if mustAffect && tag.RowsAffected() == 0 {
		httpx.Error(w, 404, "Post not found.")
		return
	}
	w.WriteHeader(204)
}

func (h Handler) Delete(w http.ResponseWriter, r *http.Request) {
	h.exec(w, r, true, `DELETE FROM posts WHERE id=$1 AND user_id=$2`, pathID(r), auth.UserID(r))
}

// Archive: PUT mengarsipkan, DELETE mengembalikan.
func (h Handler) Archive(w http.ResponseWriter, r *http.Request) {
	h.exec(w, r, true, `UPDATE posts SET archived=$3 WHERE id=$1 AND user_id=$2`, pathID(r), auth.UserID(r), r.Method == http.MethodPut)
}

// Mark: PUT menambah, DELETE menghapus like atau save.
func (h Handler) Mark(table string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodDelete {
			h.exec(w, r, false, "DELETE FROM "+table+" WHERE user_id=$1 AND post_id=$2", auth.UserID(r), pathID(r))
			return
		}
		h.exec(w, r, false, "INSERT INTO "+table+` SELECT $1,id FROM posts WHERE id=$2 AND (archived=FALSE OR user_id=$1)
			ON CONFLICT DO NOTHING`, auth.UserID(r), pathID(r))
	}
}

// AddView: satu penonton dihitung sekali per 24 jam; pemilik tidak dihitung.
func (h Handler) AddView(w http.ResponseWriter, r *http.Request) {
	me := auth.UserID(r)
	viewer := "ip:" + httpx.IP(r)
	if me != 0 {
		viewer = "user:" + strconv.FormatInt(me, 10)
	}
	h.exec(w, r, false, `WITH seen AS (
		INSERT INTO post_views (post_id,viewer) SELECT id,$2 FROM posts WHERE id=$1 AND user_id<>$3 AND archived=FALSE
		ON CONFLICT (post_id,viewer) DO UPDATE SET seen_at=now() WHERE post_views.seen_at < now()-interval '24 hours'
		RETURNING post_id)
		UPDATE posts SET views=views+1 WHERE id IN (SELECT post_id FROM seen)`, pathID(r), viewer, me)
}