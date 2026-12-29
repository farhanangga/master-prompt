// Package config membaca pengaturan dari environment dan file .env.
package config

import (
	"bufio"
	"os"
	"strings"
)

type Config struct {
	Production                                   bool
	Port, DatabaseURL, UploadDir                 string
	Origins                                      []string
	SMTPHost, SMTPPort, SMTPUser, SMTPPass, From string
}

func Load() Config {
	loadDotEnv(".env")
	return Config{
		Production:  os.Getenv("APP_ENV") == "production",
		Port:        env("PORT", "8080"),
		DatabaseURL: env("DATABASE_URL", "postgres://postgres:postgres@localhost:5432/masterprompt?sslmode=disable"),
		UploadDir:   env("UPLOAD_DIR", "uploads"),
		Origins:     strings.Split(env("ALLOWED_ORIGINS", "http://localhost:4200"), ","),
		SMTPHost:    os.Getenv("SMTP_HOST"),
		SMTPPort:    env("SMTP_PORT", "587"),
		SMTPUser:    os.Getenv("SMTP_USER"),
		SMTPPass:    os.Getenv("SMTP_PASS"),
		From:        env("SMTP_FROM", os.Getenv("SMTP_USER")),
	}
}

func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func loadDotEnv(path string) {
	f, err := os.Open(path)
	if err != nil {
		return
	}
	defer f.Close()
	for s := bufio.NewScanner(f); s.Scan(); {
		k, v, ok := strings.Cut(strings.TrimSpace(s.Text()), "=")
		if ok && !strings.HasPrefix(k, "#") && os.Getenv(k) == "" {
			os.Setenv(k, v)
		}
	}
}
