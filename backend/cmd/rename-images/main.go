// Perintah sekali jalan: ubah gambar lama menjadi JPG dengan nama baru.
// Jalankan dari folder backend: go run ./cmd/rename-images
// File lama tidak dihapus. Aman dijalankan berulang.
package main

import (
	"bytes"
	"context"
	"image"
	"image/color"
	"image/draw"
	_ "image/gif"
	"image/jpeg"
	_ "image/png"
	"log"
	"os"
	"strings"

	"master-prompt/backend/internal/config"
	"master-prompt/backend/internal/database"
	"master-prompt/backend/internal/upload"
)

func convert(dir, url, dest string) error {
	data, err := os.ReadFile(upload.Path(dir, url))
	if err != nil {
		return err
	}
	img, format, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return err // WebP tidak didukung pustaka standar: unggah ulang lewat aplikasi
	}
	if format != "jpeg" {
		canvas := image.NewRGBA(img.Bounds())
		draw.Draw(canvas, canvas.Bounds(), image.NewUniform(color.White), image.Point{}, draw.Src)
		draw.Draw(canvas, canvas.Bounds(), img, img.Bounds().Min, draw.Over)
		var out bytes.Buffer
		if err := jpeg.Encode(&out, canvas, &jpeg.Options{Quality: 90}); err != nil {
			return err
		}
		data = out.Bytes()
	}
	return upload.Write(dir, dest, data)
}

func main() {
	ctx := context.Background()
	cfg := config.Load()
	db, err := database.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatal("database: ", err)
	}
	defer db.Close()

	for _, t := range []struct{ kind, query, update string }{
		{"posts", `SELECT id,title,image FROM posts`, `UPDATE posts SET image=$2 WHERE id=$1`},
		{"profiles", `SELECT id,username,photo FROM users WHERE photo<>''`, `UPDATE users SET photo=$2 WHERE id=$1`},
	} {
		type row struct {
			id         int64
			label, url string
		}
		rows, err := db.Query(ctx, t.query)
		if err != nil {
			log.Fatal(err)
		}
		var list []row
		for rows.Next() {
			var r row
			if err := rows.Scan(&r.id, &r.label, &r.url); err != nil {
				log.Fatal(err)
			}
			list = append(list, r)
		}
		rows.Close()
		if err := rows.Err(); err != nil {
			log.Fatal(err)
		}
		for _, r := range list {
			dest := t.kind + "/" + upload.Name(r.id, r.label) + ".jpg"
			if strings.HasPrefix(r.url, upload.Prefix+t.kind+"/") {
				continue
			}
			if err := convert(cfg.UploadDir, r.url, dest); err != nil {
				log.Printf("lewati %s %d (%s): %v", t.kind, r.id, r.url, err)
				continue
			}
			if _, err := db.Exec(ctx, t.update, r.id, upload.Prefix+dest); err != nil {
				log.Fatal(err)
			}
			log.Println(r.url, "->", dest)
		}
	}
}
