"""Extract actual Muslim place-of-worship objects from a verified Sri Lanka OSM PBF.
Requires osmium==4.3.2 and shapely==2.2.0. No coordinates are fabricated.
Output is an open ODbL-derived snapshot; not government registration or mosque hours.
"""
import argparse, hashlib, json, math, re, unicodedata
from pathlib import Path
from collections import Counter
import osmium
from shapely.geometry import shape, Point, LineString
from shapely.validation import make_valid
from shapely.strtree import STRtree

def within(lat,lon): return math.isfinite(lat) and math.isfinite(lon) and 5.7<=lat<=10.1 and 79.5<=lon<=82.2
def display_name(tags):
    name=next((tags.get(k) for k in ("name","name:en","name:ta","name:si","official_name") if tags.get(k)), "")
    name=' '.join(c for c in str(name).split()).strip()
    name=''.join(c for c in name if not unicodedata.category(c).startswith('C'))
    return name[:200] or "Unnamed mosque (OpenStreetMap)"
def normalized(n): return ''.join(c for c in unicodedata.normalize("NFKC",n).casefold() if c.isalnum())
def qualifies(t):
    return t.get("amenity")=="place_of_worship" and t.get("religion")=="muslim" and not any(t.get(k) in ('yes','true','1') for k in ("disused","abandoned","demolished","construction"))
def metadata(tags, kind, ident, lat, lon, method):
    if not within(lat,lon): return None
    name=display_name(tags)
    return {"name":name,"lat":round(lat,7),"lon":round(lon,7),"osm_type":kind,"osm_id":int(ident),
            "source_url":f"https://www.openstreetmap.org/{kind}/{ident}","license":"ODbL 1.0",
            "coordinate_type":method,"unnamed":name=="Unnamed mosque (OpenStreetMap)"}
def compatible(a,b): return a['unnamed'] or b['unnamed'] or normalized(a['name'])==normalized(b['name'])
def extract(path):
    gf=osmium.geom.GeoJSONFactory()
    source_objects={}; raw={}; skipped=Counter()
    with osmium.io.Reader(str(path)) as reader:
        header=reader.header()
        stamp=header.get("osmosis_replication_timestamp")
        generator=header.get("generator")
    # C++ tag filters deliver only potential places of worship; location and area assembly
    # operate on their underlying nodes/ways before the filters.
    processor=osmium.FileProcessor(str(path)).with_locations().with_areas().with_filter(osmium.filter.TagFilter(("amenity","place_of_worship"))).with_filter(osmium.filter.TagFilter(("religion","muslim")))
    for o in processor:
        if not qualifies(o.tags):continue
        tags=dict(o.tags)
        if o.is_node():
            k=("node",int(o.id));source_objects[k]=tags
            if not o.location.valid():skipped['invalid-node']+=1;continue
            g=Point(o.location.lon,o.location.lat); method="OSM node"
        elif o.is_way():
            k=("way",int(o.id));source_objects[k]=tags
            # For closed ways the area assembler supplies the actual footprint.
            if o.is_closed():continue
            try:
                points=[(n.location.lon,n.location.lat) for n in o.nodes if n.location.valid()]
                if len(points)!=len(o.nodes) or len(points)<2:raise ValueError("Incomplete way")
                line=LineString(points)
                g=line.interpolate(0.5,normalized=True);method="OSM way midpoint"
            except (ValueError,RuntimeError):skipped['incomplete-way']+=1;continue
        elif o.is_relation():
            k=("relation",int(o.id));source_objects[k]=tags;continue
        elif o.is_area():
            k=("way" if o.from_way() else "relation",int(o.orig_id()))
            source_objects[k]=tags
            try:
                g=shape(json.loads(gf.create_multipolygon(o)))
                if not g.is_valid:g=make_valid(g)
                if g.is_empty or not g.area>0:raise ValueError("Empty or non-area geometry")
                method="Representative point within mapped footprint"
            except (ValueError,RuntimeError):skipped['invalid-area']+=1;continue
        else:continue
        point=g if g.geom_type=="Point" else g.representative_point()
        m=metadata(tags,*k,point.y,point.x,method)
        if not m:skipped['outside-Sri-Lanka-range']+=1;continue
        raw[k]=(m,g)
    # Merge obvious duplicate node/footprint records, but do not merge differently
    # named mosques merely because they are close to one another.
    keys=list(raw); rows=[raw[k][0] for k in keys]; geoms=[raw[k][1] for k in keys]
    tree=STRtree(geoms); group=list(range(len(rows)))
    def root(i):
        while group[i]!=i:group[i]=group[group[i]];i=group[i]
        return i
    def union(i,j):
        i,j=root(i),root(j)
        if i!=j:group[j]=i
    for i,g in enumerate(geoms):
        for jj in tree.query(g):
            j=int(jj)
            if j<=i or not compatible(rows[i],rows[j]):continue
            a,b=g,geoms[j]
            if a.geom_type=="Point" and b.geom_type=="Point":
                # Only identical mapped points with compatible names.
                if a.equals(b):union(i,j)
            elif a.geom_type=="Point" and b.covers(a):union(i,j)
            elif b.geom_type=="Point" and a.covers(b):union(i,j)
            elif a.area>0 and b.area>0 and a.intersection(b).area/min(a.area,b.area)>=0.90:
                union(i,j)
    groups={}
    for i in range(len(rows)):groups.setdefault(root(i),[]).append(i)
    results=[]
    for indices in groups.values():
        # Prefer named records, then mapped nodes, then largest footprint.
        first=min(indices,key=lambda i:(rows[i]['unnamed'],0 if rows[i]['osm_type']=='node' else 1,-geoms[i].area,rows[i]['osm_id']))
        m=dict(rows[first])
        if len(indices)>1:
            m['also_mapped_as']=[rows[i]['source_url'] for i in indices if i!=first]
        results.append(m)
    results.sort(key=lambda m:(m['name'].casefold(),m['osm_type'],m['osm_id']))
    unresolved=[f"{kind}/{ident}" for kind,ident in source_objects if (kind,ident) not in raw]
    report={"source_file":path.name,"source_replication_timestamp":stamp,"generator":generator,
        "tagged_objects":len(source_objects),"coordinate_valid_objects":len(raw),"deduplicated_locations":len(results),
        "merged_duplicate_objects":len(raw)-len(results),"unresolved_objects":unresolved,"skipped_reasons":dict(skipped),
        "kinds":dict(Counter(m["osm_type"] for m in results)),"named":sum(not m["unnamed"] for m in results)}
    return results,report
def main():
    p=argparse.ArgumentParser();p.add_argument('pbf',type=Path);p.add_argument('--md5-file',required=True,type=Path);p.add_argument('--output',type=Path,default=Path('data/mosques/mosque-snapshot-v20.json'));p.add_argument('--report',type=Path,default=Path('data/mosques/mosque-extraction-v20.json'));a=p.parse_args()
    expected=a.md5_file.read_text().split()[0].lower()
    with a.pbf.open('rb') as f:md5=hashlib.file_digest(f,'md5').hexdigest()
    if not re.fullmatch(r'[a-f0-9]{32}',expected) or md5!=expected:raise ValueError("Source file does not match published MD5")
    items,report=extract(a.pbf)
    if len(items)<41:raise ValueError("Country extract has fewer records than the old fallback; stop and review")
    stamp=report["source_replication_timestamp"]
    payload={"partial":True,"countrywide_extract":True,"source_snapshot":a.pbf.name,
      "as_of":stamp[:10] if stamp else "2026-12-04","source":"OpenStreetMap contributors · Geofabrik Sri Lanka extract",
      "source_url":"https://www.openstreetmap.org/copyright","extract_url":"https://download.geofabrik.de/asia/sri-lanka.html",
      "license":"ODbL 1.0","coverage":"Sri Lanka-wide OpenStreetMap extract; mapped Muslim places of worship, not an exhaustive or officially registered mosque directory. Points for mapped areas are representative positions within the footprint.","items":items}
    report["source_md5"]=md5
    a.output.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+"\n")
    a.report.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
    print(json.dumps(report,ensure_ascii=False,indent=2))
if __name__=="__main__":main()
