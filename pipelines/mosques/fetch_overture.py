"""Download Overture Places rows inside Sri Lanka that might be mosques, as a JSON array for overture_merge.py.

Runs in GitHub Actions (.github/workflows/mosques-overture.yml); needs `pip install duckdb` and internet access
to the public Overture bucket (no account or key). The SQL filter is loose on purpose; overture_merge.py makes
the real decision, and its rules are unit-tested.

Overture has renamed category fields between releases, so the script reads the schema first and uses
whichever of `categories` / `basic_category` / `taxonomy` the release has.
"""
import argparse, json, re, sys
import duckdb

BUCKET = 's3://overturemaps-us-west-2/release/{rel}/theme=places/type=place/*'
WORDS = r"(?i)(masji|masjee|mosque|musjid|jum+[ae]?h?|palli ?vas|மஸ்ஜித்|பள்ளி|ජුම්මා|මුස්ලිම්|takk?iya|thakk?iya|zawiya)"


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument('--release', required=True)
    p.add_argument('--output', required=True)
    a = p.parse_args(argv)
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}(\.\d+)?', a.release):
        sys.exit('Bad release name')
    con = duckdb.connect()
    for ext in ('httpfs', 'spatial'):
        con.execute(f'INSTALL {ext}; LOAD {ext};')
    con.execute("SET s3_region='us-west-2';")
    src = f"read_parquet('{BUCKET.format(rel=a.release)}', hive_partitioning=1)"
    cols = {r[0]: r[1] for r in con.execute(f'DESCRIBE SELECT * FROM {src}').fetchall()}
    if 'categories' in cols:
        cat, alt = 'categories.primary', 'categories.alternate'
    elif 'taxonomy' in cols:
        cat, alt = 'taxonomy.primary', 'taxonomy.alternates'
    elif 'basic_category' in cols:
        cat, alt = 'basic_category', 'NULL'
    else:
        sys.exit('No category field in this release: ' + ', '.join(cols))
    country = 'addresses[1].country' if 'addresses' in cols else 'NULL'
    conf = 'confidence' if 'confidence' in cols else 'NULL'
    sql = f"""
      SELECT id, names.primary AS name, {cat} AS category, {alt} AS alternate, {conf} AS confidence,
             ST_Y(geometry) AS lat, ST_X(geometry) AS lon, {country} AS country
      FROM {src}
      WHERE bbox.xmin BETWEEN 79.4 AND 82.3 AND bbox.ymin BETWEEN 5.6 AND 10.2
        AND (lower(coalesce({cat}, '')) LIKE '%mosque%' OR lower(coalesce({cat}, '')) LIKE '%islam%'
             OR lower(coalesce({cat}, '')) LIKE '%muslim%'
             OR regexp_matches(coalesce(names.primary, ''), '{WORDS}'))
    """
    rows = con.execute(sql).fetchall()
    names = ['id', 'name', 'category', 'alternate', 'confidence', 'lat', 'lon', 'country']
    out = [dict(zip(names, r)) for r in rows]
    for o in out:
        if o['alternate'] is not None and not isinstance(o['alternate'], list):
            o['alternate'] = list(o['alternate'])
    with open(a.output, 'w') as f:
        json.dump(out, f, ensure_ascii=False, default=str)
    print(f'{len(out)} candidate rows from {a.release}')


if __name__ == '__main__':
    main()
