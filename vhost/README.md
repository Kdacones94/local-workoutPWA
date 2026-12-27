# IronGrindr virtual host directory

`IRONGRINDR_VHOST_DIR` from [`conf/paths.env`](../conf/paths.env) is the project document root for the built PWA. The default is `vhost/html/`.

`scripts/publish-nginx.sh` copies `dist/` here, then `scripts/install-nginx-site.sh` writes that tree into the machine document root:

```text
/var/www/irongrindr
/var/www/irongrindr/html
```

The site directory contains the `html` document root. nginx serves that path as a static site. This is file hosting, not PHP. nginx workers cannot read `/home/kyle`, so the machine root is a copied tree.

The vhost template is [`conf/nginx.local.conf`](../conf/nginx.local.conf). The installed file lives at `/etc/nginx/sites-available/irongrindr` and is enabled with a symlink in `/etc/nginx/sites-enabled/irongrindr`.

```bash
npm run build
npm run publish:nginx
```
