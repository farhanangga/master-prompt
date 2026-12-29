package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"time"

	"master-prompt/backend/internal/auth"
	"master-prompt/backend/internal/comment"
	"master-prompt/backend/internal/config"
	"master-prompt/backend/internal/database"
	"master-prompt/backend/internal/httpx"
	"master-prompt/backend/internal/mailer"
	"master-prompt/backend/internal/post"
	"master-prompt/backend/internal/upload"
	"master-prompt/backend/internal/user"
)

func main() {
	cfg := config.Load()
	if cfg.Production && cfg.SMTPHost == "" {
		log.Fatal("SMTP_HOST wajib diisi di production")
	}
	db, err := database.Open(context.Background(), cfg.DatabaseURL)
	if err != nil {
		log.Fatal("database: ", err)
	}
	defer db.Close()
	if err := os.MkdirAll(cfg.UploadDir, 0o755); err != nil {
		log.Fatal(err)
	}

	a := &auth.Handler{DB: db, Mail: mailer.New(cfg), Secure: cfg.Production}
	u := user.Handler{DB: db, Dir: cfg.UploadDir}
	p := post.Handler{DB: db, Dir: cfg.UploadDir}
	c := comment.Handler{DB: db}
	up := upload.Handler{Dir: cfg.UploadDir}
	limit, need := limiter(), auth.Required

	m := http.NewServeMux()
	m.HandleFunc("GET /api/health", func(w http.ResponseWriter, _ *http.Request) {
		httpx.JSON(w, 200, map[string]string{"status": "ok"})
	})

	m.HandleFunc("POST /api/auth/send-code", limit(a.SendCode))
	m.HandleFunc("POST /api/auth/register", limit(a.Register))
	m.HandleFunc("POST /api/auth/login", limit(a.Login))
	m.HandleFunc("POST /api/auth/reset-password", limit(a.ResetPassword))
	m.HandleFunc("POST /api/auth/change-email", limit(need(a.ChangeEmail)))
	m.HandleFunc("POST /api/auth/change-password", limit(need(a.ChangePassword)))
	m.HandleFunc("POST /api/auth/logout", a.Logout)

	m.HandleFunc("GET /api/me", need(u.Me))
	m.HandleFunc("PATCH /api/me", need(u.UpdateMe))
	m.HandleFunc("GET /api/users/{username}", u.Get)
	m.HandleFunc("GET /api/users/{username}/followers", u.People(true))
	m.HandleFunc("GET /api/users/{username}/following", u.People(false))
	m.HandleFunc("PUT /api/users/{username}/follow", need(u.Follow))
	m.HandleFunc("DELETE /api/users/{username}/follow", need(u.Follow))

	m.HandleFunc("GET /api/posts", p.List)
	m.HandleFunc("POST /api/posts", need(p.Create))
	m.HandleFunc("GET /api/posts/{id}", p.Get)
	m.HandleFunc("PUT /api/posts/{id}", need(p.Update))
	m.HandleFunc("DELETE /api/posts/{id}", need(p.Delete))
	m.HandleFunc("POST /api/posts/{id}/view", p.AddView)
	for _, method := range []string{"PUT", "DELETE"} {
		m.HandleFunc(method+" /api/posts/{id}/like", need(p.Mark("likes")))
		m.HandleFunc(method+" /api/posts/{id}/save", need(p.Mark("saves")))
		m.HandleFunc(method+" /api/posts/{id}/archive", need(p.Archive))
	}

	m.HandleFunc("GET /api/posts/{id}/comments", c.List)
	m.HandleFunc("POST /api/posts/{id}/comments", need(c.Create))
	m.HandleFunc("DELETE /api/comments/{id}", need(c.Delete))

	m.HandleFunc("POST /api/uploads", need(up.Save))
	m.HandleFunc("GET /api/uploads/{name}", up.Serve)
	m.HandleFunc("GET /api/uploads/{kind}/{name}", up.Serve)

	server := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      protect(cfg.Origins, a.Load(m)),
		ReadTimeout:  30 * time.Second,
		WriteTimeout: 30 * time.Second,
		IdleTimeout:  time.Minute,
	}
	if !cfg.Production {
		server.Addr = "127.0.0.1:" + cfg.Port
	}
	log.Println("API berjalan di http://localhost:" + cfg.Port)
	log.Fatal(server.ListenAndServe())
}
