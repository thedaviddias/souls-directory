# Public catalogue

`catalogue.json.gz` contains published catalogue records and their downloadable
Markdown. It is checked in so Vercel can build the original Next.js frontend
from Git without credentials or access to the retired Convex deployment.

To regenerate the catalogue from an authorized private backup, run these
commands from the repository root. Keep the full backup and the uncompressed
intermediate file outside Git.

```sh
python3 apps/web/scripts/export-static-catalogue.py /private/path/backup.zip /private/path/catalogue.json --include-ui-data
gzip -n -9 -c /private/path/catalogue.json > apps/web/data/catalogue.json.gz
```

Only active, published entries are included. Account records and credentials
belong in the private backup.
