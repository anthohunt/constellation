# Security

Please report vulnerabilities privately, through GitHub's **Report a vulnerability** button (Security tab of this repository), not in a public issue.


## Deployment notes

- The admin console is closed until `ADMIN_PASS` is set to a value other than the sample one.
- `SESSION_SECRET` must be a long random value in production.
- The server has no rate limiting of its own: put it behind a reverse proxy (Traefik, Caddy, nginx) with HTTPS.
