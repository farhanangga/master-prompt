// Package mailer mengirim kode verifikasi lewat SMTP.
package mailer

import (
	"bytes"
	"encoding/base64"
	"fmt"
	"html"
	"log"
	"mime/multipart"
	"net/smtp"
	"net/textproto"
	"os"
	"strings"
	"time"

	"master-prompt/backend/internal/config"
)

type Mailer struct{ cfg config.Config }

func New(cfg config.Config) Mailer { return Mailer{cfg} }

// subjek, judul, dan penjelasan per tujuan kode
var texts = map[string][3]string{
	"signup":       {"Confirm your email", "Confirm your email", "Enter this code to finish creating your account."},
	"reset":        {"Reset your password", "Reset your password", "Enter this code to choose a new password."},
	"change_email": {"Confirm your new email", "Confirm your new email", "Enter this code to use this address for your account."},
}

func (m Mailer) SendCode(to, code, purpose string) error {
	c := m.cfg
	if c.SMTPHost == "" { // hanya development, lihat pengecekan di main.go
		log.Printf("KODE VERIFIKASI untuk %s: %s", to, code)
		return nil
	}
	msg, err := message(c.From, to, code, purpose)
	if err != nil {
		return err
	}
	return smtp.SendMail(c.SMTPHost+":"+c.SMTPPort, smtp.PlainAuth("", c.SMTPUser, c.SMTPPass, c.SMTPHost), c.From, []string{to}, msg)
}

// message menyusun email HTML dengan versi teks, tanpa lampiran.
func message(from, to, code, purpose string) ([]byte, error) {
	t := texts[purpose]
	plain := fmt.Sprintf("%s\n\n%s\n\nYour code: %s\nIt expires in 10 minutes.\n\nIf you did not ask for this, ignore this email.\n", t[1], t[2], code)
	// Logo dimuat dari URL publik. Kalau kosong, kepala email hanya berisi nama.
	img := ""
	if u := os.Getenv("MAIL_LOGO_URL"); u != "" {
		img = `<img src="` + html.EscapeString(u) + `" width="32" alt="" style="vertical-align:middle;margin-right:10px;">`
	}
	page := fmt.Sprintf(layout, img, t[1], t[2], code)

	var alt bytes.Buffer
	a := multipart.NewWriter(&alt)
	add := func(w *multipart.Writer, kind string, body []byte) error {
		h := textproto.MIMEHeader{"Content-Type": {kind}, "Content-Transfer-Encoding": {"base64"}}
		p, err := w.CreatePart(h)
		if err != nil {
			return err
		}
		s := base64.StdEncoding.EncodeToString(body)
		for len(s) > 76 {
			fmt.Fprint(p, s[:76], "\r\n")
			s = s[76:]
		}
		_, err = fmt.Fprint(p, s)
		return err
	}
	if err := add(a, "text/plain; charset=UTF-8", []byte(plain)); err != nil {
		return nil, err
	}
	if err := add(a, "text/html; charset=UTF-8", []byte(page)); err != nil {
		return nil, err
	}
	a.Close()

	head := strings.Join([]string{
		"From: Prompt Master <" + from + ">",
		"To: " + to,
		"Subject: " + t[0],
		"Date: " + time.Now().Format(time.RFC1123Z),
		"MIME-Version: 1.0",
		"Content-Type: multipart/alternative; boundary=" + a.Boundary(),
	}, "\r\n")
	return append([]byte(head+"\r\n\r\n"), alt.Bytes()...), nil
}

// Gaya inline dan tabel supaya tampil konsisten di Gmail dan Outlook.
const layout = `<!doctype html>
<html><body style="margin:0;padding:0;background:#f4f4f4;">
<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="background:#f4f4f4;padding:32px 12px;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#000;">
<tr><td align="center">
<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border:1px solid #e5e5e5;border-radius:16px;">
<tr><td style="padding:24px 32px;border-bottom:1px solid #eee;">
%s
<span style="font-family:'Bricolage Grotesque',Arial,sans-serif;font-size:19px;font-weight:800;vertical-align:middle;">Prompt Master</span>
</td></tr>
<tr><td style="padding:32px;">
<h1 style="margin:0 0 8px;font-family:'Bricolage Grotesque',Arial,sans-serif;font-size:26px;line-height:1.25;">%s</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#555;">%s</p>
<div style="background:#000;color:#fff;border-radius:12px;padding:20px;text-align:center;font-family:Consolas,Menlo,monospace;font-size:34px;font-weight:700;letter-spacing:10px;">%s</div>
<p style="margin:16px 0 0;text-align:center;"><span style="background:#fff1c2;border-radius:99px;padding:5px 12px;font-size:13px;">Expires in 10 minutes</span></p>
<p style="margin:28px 0 0;font-size:13px;line-height:1.6;color:#666;">Never share this code. If you did not ask for it, you can ignore this email.</p>
</td></tr>
</table>
<p style="margin:16px 0 0;font-size:12px;color:#666;">Prompt Master, a place to share prompts that work.</p>
</td></tr></table>
</body></html>`