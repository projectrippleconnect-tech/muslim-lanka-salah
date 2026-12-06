"""Create v29 from the exact v28 release (release/index-v28.ts): Discover becomes the HAC directory, and More merges into it.

Owner request 2026-12-06:
  * The More and Discover tabs felt like the same thing: merge them. The bottom bar now has three tabs:
    Today, Nearby, Discover. Discover holds the halal directory first and "Your space" (the old More list,
    same buttons and ids) below it, plus "Stop using location".
  * Scan a product, Find a restaurant and Find a local alternative must work. They now run on a nightly
    mirror of the public HAC website (hac.lk), read through a new read-only endpoint ?api=hac.
      - Search: brand or company name, or a barcode number.
      - Scan: the camera (BarcodeDetector, where the phone supports it) reads the barcode; the existing
        ?api=lookup identifies the product (Open Food Facts) and the brand is matched against HAC.
        A brand-name match is labelled as such: "check the pack for the HAC logo".
      - Restaurants near me: outlets of HAC-certified restaurant brands, nearest first. Distances are
        worked out on the phone: the location is never sent anywhere (AGENTS.md section 7).
      - Local alternative: other HAC-certified brands in the same HAC category.
    Not being in HAC's list is never shown as "not halal". Cancelled and delisted brands are shown as such.
  * The old embedded ?view=discover page (empty catalog) is no longer shown; its server code is unchanged.
  * HAC links point at www.hac.lk (the old vn1.hac.lk "suspended" pages moved to "cancelled").
Server: adds ?api=hac (GET/HEAD) -> RPC hac_directory_public (anon key), 10-minute memory cache, serves the
last good copy if the database is briefly unreachable, 503 {available:false} before the migration is applied.
Rollback: release/index-v28.ts.
"""
from pathlib import Path
import json, re

base = Path('release/index-v28.ts').read_text()
m = re.search(r'const salahHtml=(".*");\n', base)
h = json.loads(m.group(1))


def swap(old, new):
    global h
    assert h.count(old) == 1, (old[:100], h.count(old))
    h = h.replace(old, new, 1)


def sswap(old, new):
    global base
    assert base.count(old) == 1, (old[:100], base.count(old))
    base = base.replace(old, new, 1)


# ---------------------------------------------------------------- markup: one Discover tab, no More tab
more_start = h.index('<div class="more-list">')
more_end = h.index('</div><div class="hac-card">', more_start) + len('</div>')
MORE_LIST = h[more_start:more_end]
assert 'id="moreReminders"' in MORE_LIST and 'id="moreDisplay"' in MORE_LIST

old_discover = '<section class="tab-view" id="discoverTab" aria-label="Products, restaurants, alternatives and verified source directory"><iframe id="discoverFrame" title="Muslim Lanka — Discover" src="?view=discover" loading="lazy" referrerpolicy="no-referrer"></iframe></section>'
old_more_start = h.index('<section class="tab-view" id="moreTab">')
old_more_end = h.index('</section>', old_more_start) + len('</section>')
OLD_MORE = h[old_more_start:old_more_end]
assert 'id="locationStop"' in OLD_MORE and 'vn1.hac.lk' in OLD_MORE

EXT = 'target="_blank" rel="noopener noreferrer"'
NEW_DISCOVER = (
    '<section class="tab-view" id="discoverTab" aria-label="Discover: halal directory and settings">'
    '<div class="section-header"><p class="eyebrow" data-ui="dscEyebrow">DISCOVER</p><h1 data-ui="dscTitle">Halal directory</h1></div>'
    '<div id="hacBlock">'
    '<div class="dsc-actions">'
    '<button type="button" class="dsc-act" id="dscScan"><span class="dsc-ico" aria-hidden="true">▦</span><span data-ui="dscScan">Scan a product</span></button>'
    '<button type="button" class="dsc-act" id="dscRest"><span class="dsc-ico" aria-hidden="true">♨</span><span data-ui="dscRest">Restaurants near me</span></button>'
    '<button type="button" class="dsc-act" id="dscAlt"><span class="dsc-ico" aria-hidden="true">✦</span><span data-ui="dscAlt">Local alternative</span></button>'
    '</div>'
    '<div class="dsc-search"><input type="search" id="dscInput" maxlength="100" autocomplete="off" enterkeyhint="search" aria-label="Brand, company or barcode" placeholder="Brand, company or barcode"><button type="button" id="dscGo" data-ui="dscSearch">Search</button></div>'
    '<div id="dscScanner" class="dsc-scanner" hidden><video id="dscVideo" playsinline muted></video><button type="button" id="dscScanStop" data-ui="dscStopCamera">Stop camera</button></div>'
    '<p id="dscStatus" class="dsc-status" role="status" aria-live="polite"></p>'
    '<div id="dscResults"></div>'
    '<p id="dscSource" class="dsc-source"></p>'
    '<div class="hac-card"><h2 data-ui="hacTitle">HAC certification directory</h2><div class="nearby-actions">'
    f'<a href="https://www.hac.lk/en/certified-brands/consumer" {EXT} data-ui="dscCertifiedBrands">Certified brands</a>'
    f'<a href="https://www.hac.lk/en/cancelled-brands" {EXT} data-ui="dscCancelledBrands">Cancelled brands</a>'
    f'<a href="https://www.hac.lk/en/cancelled-companies" {EXT} data-ui="dscCancelledCompanies">Cancelled companies</a>'
    '</div></div>'
    '</div>'
    '<div class="dsc-space"><p class="eyebrow" data-i18n="more">MORE</p><h2 data-i18n="yourSpace">Your space</h2></div>'
    + MORE_LIST +
    '<div class="nearby-actions"><button id="locationStop" data-ui="stopLocation">Stop using location</button></div>'
    '</section>'
)
swap(old_discover + '\n' + OLD_MORE, NEW_DISCOVER)

# Bottom bar: drop the More button (Discover now holds those settings).
more_btn = re.search(r'<button class="nav-button" data-tab="more">.*?</button>', h).group(0)
swap(more_btn, '')

# ---------------------------------------------------------------- CSS
swap('#discoverTab{padding:0;overflow:hidden}#discoverFrame{display:block;border:0;width:100%;height:100%;flex:1;background:#f6f7f4}', '')
DSC_CSS = (
    '#discoverTab>*{flex-shrink:0}#discoverTab .section-header{padding-bottom:14px}#discoverTab>.nearby-actions{margin-bottom:18px}'
    '.dsc-actions{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}'
    '.dsc-act{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:88px;padding:10px 6px;border:1px solid #dfe9df;border-radius:16px;background:#fff;color:#1d5443;font-size:12px;font-weight:750;line-height:1.25;text-align:center;cursor:pointer}'
    '.dsc-act:focus-visible,.dsc-search button:focus-visible,.dsc-linkbtn:focus-visible{outline:2px solid #316e5a}'
    '.dsc-act.on{background:#e6f1ea;border-color:#9cc3ad}.dsc-ico{font-size:20px;color:#2b7656}'
    '.dsc-search{display:flex;gap:8px;margin-top:12px}.dsc-search input{flex:1;min-width:0;font:inherit;font-size:16px;padding:12px 13px;border:1px solid #c9d8cd;border-radius:13px;background:#fff;color:#20392f}'
    '.dsc-search button{padding:0 16px;border:0;border-radius:13px;background:#1d6347;color:#fff;font-weight:750;font-size:14px}'
    '.dsc-scanner{margin-top:10px;border-radius:16px;overflow:hidden;background:#0f2a21;position:relative}.dsc-scanner video{display:block;width:100%;max-height:260px;object-fit:cover}'
    '.dsc-scanner button{position:absolute;right:8px;bottom:8px;padding:8px 12px;border:0;border-radius:10px;background:#fff;color:#1d5443;font-weight:700}'
    '.dsc-status{min-height:0;margin:10px 2px 0;font-size:13px;color:#4f675a;line-height:1.45}.dsc-status:empty{display:none}'
    '#dscResults{display:flex;flex-direction:column;gap:10px;margin-top:10px}#dscResults:empty{display:none}'
    '.dsc-card{padding:14px;background:#fff;border:1px solid #dfe9df;border-radius:16px}.dsc-card-warn{border-color:#ecd3b4}'
    '.dsc-card h3,.dsc-recent h3,.dsc-alt-list h3{font-size:14px;margin:0 0 8px;color:#234f40}'
    '.dsc-card-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.dsc-name{min-width:0}.dsc-name strong{display:block;font-size:15px;color:#1f3e33}.dsc-name small{display:block;font-size:12px;color:#6a7d71;margin-top:2px}'
    '.dsc-badge{flex:none;font-size:11px;font-weight:800;padding:4px 8px;border-radius:999px;white-space:nowrap}.dsc-badge.ok{background:#e1f3e8;color:#1c6a45}.dsc-badge.bad{background:#fde8e6;color:#9b3b33}.dsc-badge.warn{background:#fff3d9;color:#7b5a12}'
    '.dsc-cats{font-size:12px;color:#5d7266;margin:8px 0 0}.dsc-excl{font-size:12px;color:#9b3b33;margin:6px 0 0;font-weight:650}'
    '.dsc-outlets{margin-top:10px;border-top:1px solid #edf1ed}.dsc-outlets-head{font-size:11px;color:#6a7d71;margin:8px 0 2px;text-transform:uppercase;letter-spacing:.6px;font-weight:750}'
    '.dsc-outlet{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid #f0f3f0}.dsc-outlet:last-child{border-bottom:0}'
    '.dsc-outlet-text{min-width:0}.dsc-outlet-text strong{display:block;font-size:13px;color:#23443a}.dsc-outlet-text small{display:block;font-size:12px;color:#6a7d71;line-height:1.4}.dsc-brand{display:block;font-size:11px;font-weight:800;color:#2b7656;text-transform:uppercase;letter-spacing:.4px}'
    '.dsc-outlet-side{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:5px}.dsc-km{font-size:12px;font-weight:750;color:#23443a}.dsc-dir{font-size:12px;font-weight:750;color:#1d6347}'
    '.dsc-more,.dsc-linkbtn{border:0;background:none;color:#1d6347;font-weight:750;font-size:13px;padding:8px 0;cursor:pointer}'
    '.dsc-links{display:flex;gap:16px;flex-wrap:wrap;margin-top:8px;align-items:center}.dsc-links a{font-size:13px;font-weight:700;color:#1d6347}'
    '.dsc-recent{padding:14px;background:#fff;border:1px solid #dfe9df;border-radius:16px}.dsc-recent-row{display:flex;justify-content:space-between;width:100%;padding:8px 0;border:0;border-top:1px solid #f0f3f0;background:none;font:inherit;font-size:13px;color:#23443a;text-align:left}.dsc-recent-row small{color:#6a7d71}'
    '.dsc-product{padding:14px;background:#f0f6f1;border-radius:16px;display:flex;flex-direction:column;gap:3px}.dsc-product strong{font-size:15px;color:#1f3e33}.dsc-product span,.dsc-product small{font-size:12px;color:#5d7266}.dsc-product a{font-size:11px;color:#5d7266}'
    '.dsc-note{font-size:12px;color:#7b5a12;background:#fff7e3;border-radius:12px;padding:9px 11px;margin:0}.dsc-empty{font-size:13px;color:#4f675a;line-height:1.5;margin:0;padding:12px 14px;background:#f2f5f1;border-radius:14px}'
    '.dsc-select{font:inherit;font-size:15px;padding:11px 12px;border:1px solid #c9d8cd;border-radius:13px;background:#fff;color:#20392f;width:100%}.dsc-alt-list{display:flex;flex-direction:column;gap:10px}'
    '.dsc-source{font-size:11px;color:#6a7b70;margin:12px 2px 0;line-height:1.5}.dsc-source a{color:#4f675a}.dsc-stale{color:#9b3b33}'
    '.dsc-browse .dsc-select{margin-bottom:6px}.dsc-rows{display:flex;flex-direction:column}.dsc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;padding:10px 0;border:0;border-top:1px solid #f0f3f0;background:none;font:inherit;text-align:left;color:#23443a;cursor:pointer}.dsc-row-text{min-width:0}.dsc-row-text strong{display:block;font-size:14px}.dsc-row-text small{display:block;font-size:12px;color:#6a7d71}.dsc-rows .dsc-card{margin:6px 0}'
    '.dsc-space{margin:22px 2px 10px}.dsc-space h2{font-size:20px;margin:2px 0 0;color:#234f40}'
    '@media(max-width:350px){.dsc-act{min-height:78px;font-size:11px}}'
)
swap('.osm-credit{', DSC_CSS + '.osm-credit{')

# ---------------------------------------------------------------- behaviour
# Settings switch "discover" now hides only the directory, never the settings that live in the same tab.
swap("const on=mlRemote.discover.enabled;document.querySelectorAll('[data-tab=\"discover\"]').forEach(b=>b.hidden=!on);const hl=$('halalLink');if(hl)hl.hidden=!on;if(!on&&$('discoverTab')?.classList.contains('active'))selectTab('today')}",
     "const on=mlRemote.discover.enabled;const hb=$('hacBlock');if(hb)hb.hidden=!on;const hl=$('halalLink');if(hl)hl.hidden=!on}")
swap("function selectTab(tab){", "function selectTab(tab){if(tab==='discover')setTimeout(hacOpen,0);else hacStopCamera();")
swap("function paint(){paintNew();}", "function paint(){paintNew();hacPaint();}")
swap("$('halalLink').onclick=()=>selectTab('discover');", "$('halalLink').onclick=()=>{selectTab('discover');hacRestaurants()};")

STRINGS = {
    'en': dict(
        dscEyebrow='DISCOVER', dscTitle='Halal directory', dscScan='Scan a product', dscRest='Restaurants near me', dscAlt='Local alternative',
        dscPlaceholder='Brand, company or barcode', dscSearch='Search', dscLoading='Loading the HAC directory…',
        dscUnavailable='The HAC directory is not available right now. Use the HAC links below.',
        dscSource='Source: Halal Assessment Council (hac.lk), copied daily', dscUpdated='updated', dscStale='This copy is more than 3 days old. Check hac.lk for the latest.',
        dscCount='{b} brands · {o} outlets', dscCertified='HAC certified', dscCancelled='Cancelled by HAC', dscUnknown='Status unclear: check hac.lk', dscDelisted='No longer listed by HAC',
        dscExcluded='Not covered:', dscOutlets='outlets', dscNearest='nearest first', dscDirections='Directions', dscViewHac='View on hac.lk',
        dscNoMatch="No brand found. Our copy of HAC's list may be incomplete, so also check hac.lk. Not being listed does not mean a product is not halal.",
        dscNeedLocation='Allow location to sort by distance. Your location stays on this phone.', dscKm='km',
        dscRecent='Recent HAC changes', dscAdded='Added', dscNowCancelled='Cancelled', dscRemoved='Removed from HAC list',
        dscScanUnsupported="Camera scanning isn't supported here. Type the barcode number instead.", dscScanning='Point the camera at the barcode', dscStopCamera='Stop camera',
        dscCameraDenied='Camera permission was refused. Type the barcode number instead.', dscBadBarcode='That barcode number is not valid.',
        dscProductUnknown="This barcode isn't in the open product database. Try searching the brand name.", dscBrandMatch='Brand name match: check the pack for the HAC logo.',
        dscBrandNotListed="{brand} isn't in the HAC list. That does not mean it isn't halal.", dscAltFor='HAC-certified brands in the same category as {brand}',
        dscAltPick='Choose a category', dscAltCat='HAC-certified brands in {cat}', dscAltNone='No other certified brands in this category yet.',
        dscLookupFailed='The barcode lookup is unavailable right now.', dscCertifiedBrands='Certified brands', dscCancelledBrands='Cancelled brands', dscCancelledCompanies='Cancelled companies',
        dscRestNone='No HAC-certified restaurants in our copy yet.', dscProduct='Product', dscFindAlt='Find an alternative', dscRestTitle='HAC-certified restaurant outlets',
        dscProductData='Product data: Open Food Facts (ODbL)', dscAll='All HAC brands', dscAllCats='All categories', dscOnlyCancelled='Cancelled by HAC', dscShowMore='Show more'),
    'ta': dict(
        dscEyebrow='கண்டறி', dscTitle='ஹலால் கோப்பகம்', dscScan='பொருளை ஸ்கேன் செய்', dscRest='அருகிலுள்ள உணவகங்கள்', dscAlt='உள்ளூர் மாற்று',
        dscPlaceholder='பிராண்ட், நிறுவனம் அல்லது பார்கோடு', dscSearch='தேடு', dscLoading='HAC கோப்பகம் ஏற்றப்படுகிறது…',
        dscUnavailable='HAC கோப்பகம் இப்போது கிடைக்கவில்லை. கீழே உள்ள HAC இணைப்புகளைப் பயன்படுத்தவும்.',
        dscSource='மூலம்: ஹலால் மதிப்பீட்டுச் சபை (hac.lk), தினமும் நகலெடுக்கப்படுகிறது', dscUpdated='புதுப்பிக்கப்பட்டது', dscStale='இந்த நகல் 3 நாட்களுக்கு மேல் பழையது. சமீபத்திய தகவலுக்கு hac.lk ஐப் பார்க்கவும்.',
        dscCount='{b} பிராண்டுகள் · {o} கிளைகள்', dscCertified='HAC சான்றளிக்கப்பட்டது', dscCancelled='HAC ரத்து செய்தது', dscUnknown='நிலை தெளிவில்லை: hac.lk பார்க்கவும்', dscDelisted='HAC பட்டியலில் இனி இல்லை',
        dscExcluded='உள்ளடக்கப்படாதவை:', dscOutlets='கிளைகள்', dscNearest='அருகிலுள்ளவை முதலில்', dscDirections='வழி', dscViewHac='hac.lk இல் பார்க்க',
        dscNoMatch='பிராண்ட் கிடைக்கவில்லை. எங்கள் நகல் முழுமையற்றதாக இருக்கலாம், hac.lk ஐயும் பார்க்கவும். பட்டியலில் இல்லை என்பதால் ஹலால் இல்லை என்று அர்த்தமல்ல.',
        dscNeedLocation='தூரத்தின்படி வரிசைப்படுத்த இருப்பிட அனுமதி அளிக்கவும். உங்கள் இருப்பிடம் இந்தத் தொலைபேசியிலேயே இருக்கும்.', dscKm='கி.மீ',
        dscRecent='சமீபத்திய HAC மாற்றங்கள்', dscAdded='சேர்க்கப்பட்டது', dscNowCancelled='ரத்து செய்யப்பட்டது', dscRemoved='HAC பட்டியலிலிருந்து நீக்கப்பட்டது',
        dscScanUnsupported='இங்கே கேமரா ஸ்கேன் ஆதரிக்கப்படவில்லை. பார்கோடு எண்ணைத் தட்டச்சு செய்யவும்.', dscScanning='கேமராவை பார்கோடு நோக்கிக் காட்டவும்', dscStopCamera='கேமராவை நிறுத்து',
        dscCameraDenied='கேமரா அனுமதி மறுக்கப்பட்டது. பார்கோடு எண்ணைத் தட்டச்சு செய்யவும்.', dscBadBarcode='இந்தப் பார்கோடு எண் செல்லாது.',
        dscProductUnknown='இந்தப் பார்கோடு திறந்த பொருள் தரவுத்தளத்தில் இல்லை. பிராண்ட் பெயரால் தேடவும்.', dscBrandMatch='பிராண்ட் பெயர் பொருத்தம்: பொதியில் HAC சின்னத்தைச் சரிபார்க்கவும்.',
        dscBrandNotListed='{brand} HAC பட்டியலில் இல்லை. அதனால் ஹலால் இல்லை என்று அர்த்தமல்ல.', dscAltFor='{brand} உள்ள அதே வகையில் HAC சான்றளித்த பிராண்டுகள்',
        dscAltPick='ஒரு வகையைத் தேர்ந்தெடுக்கவும்', dscAltCat='{cat} வகையில் HAC சான்றளித்த பிராண்டுகள்', dscAltNone='இந்த வகையில் வேறு சான்றளிக்கப்பட்ட பிராண்டுகள் இன்னும் இல்லை.',
        dscLookupFailed='பார்கோடு தேடல் இப்போது கிடைக்கவில்லை.', dscCertifiedBrands='சான்றளிக்கப்பட்ட பிராண்டுகள்', dscCancelledBrands='ரத்து செய்யப்பட்ட பிராண்டுகள்', dscCancelledCompanies='ரத்து செய்யப்பட்ட நிறுவனங்கள்',
        dscRestNone='எங்கள் நகலில் HAC சான்றளித்த உணவகங்கள் இன்னும் இல்லை.', dscProduct='பொருள்', dscFindAlt='மாற்றைக் கண்டறி', dscRestTitle='HAC சான்றளித்த உணவகக் கிளைகள்',
        dscProductData='பொருள் தகவல்: Open Food Facts (ODbL)', dscAll='அனைத்து HAC பிராண்டுகளும்', dscAllCats='அனைத்து வகைகளும்', dscOnlyCancelled='HAC ரத்து செய்தவை', dscShowMore='மேலும் காட்டு'),
    'si': dict(
        dscEyebrow='සොයන්න', dscTitle='හලාල් නාමාවලිය', dscScan='නිෂ්පාදනයක් ස්කෑන් කරන්න', dscRest='අසල අවන්හල්', dscAlt='දේශීය විකල්පයක්',
        dscPlaceholder='වෙළඳ නාමය, සමාගම හෝ බාර්කෝඩය', dscSearch='සොයන්න', dscLoading='HAC නාමාවලිය පූරණය වෙමින්…',
        dscUnavailable='HAC නාමාවලිය දැන් ලබා ගත නොහැක. පහත HAC සබැඳි භාවිත කරන්න.',
        dscSource='මූලාශ්‍රය: හලාල් තක්සේරු සභාව (hac.lk), දිනපතා පිටපත් කෙරේ', dscUpdated='යාවත්කාලීන කළේ', dscStale='මෙම පිටපත දින 3කට වඩා පැරණියි. නවතම තොරතුරු සඳහා hac.lk බලන්න.',
        dscCount='වෙළඳ නාම {b} · ශාඛා {o}', dscCertified='HAC සහතික කළ', dscCancelled='HAC අවලංගු කළ', dscUnknown='තත්ත්වය අපැහැදිලියි: hac.lk බලන්න', dscDelisted='HAC ලැයිස්තුවේ තවදුරටත් නැත',
        dscExcluded='ආවරණය නොවේ:', dscOutlets='ශාඛා', dscNearest='ළඟම ඒවා මුලින්', dscDirections='මාර්ගය', dscViewHac='hac.lk හි බලන්න',
        dscNoMatch='වෙළඳ නාමයක් හමු නොවීය. අපගේ පිටපත අසම්පූර්ණ විය හැකි බැවින් hac.lk ද බලන්න. ලැයිස්තුවේ නොමැති වීමෙන් හලාල් නොවන බවක් අදහස් නොවේ.',
        dscNeedLocation='දුර අනුව පෙළගැස්වීමට ස්ථාන අවසරය දෙන්න. ඔබගේ ස්ථානය මෙම දුරකථනයේම පවතී.', dscKm='කි.මී.',
        dscRecent='මෑත HAC වෙනස්කම්', dscAdded='එක් කළා', dscNowCancelled='අවලංගු කළා', dscRemoved='HAC ලැයිස්තුවෙන් ඉවත් කළා',
        dscScanUnsupported='මෙහි කැමරා ස්කෑන් කිරීම සහාය නොදක්වයි. බාර්කෝඩ් අංකය ටයිප් කරන්න.', dscScanning='කැමරාව බාර්කෝඩය දෙසට යොමු කරන්න', dscStopCamera='කැමරාව නවත්වන්න',
        dscCameraDenied='කැමරා අවසරය ප්‍රතික්ෂේප විය. බාර්කෝඩ් අංකය ටයිප් කරන්න.', dscBadBarcode='මෙම බාර්කෝඩ් අංකය වලංගු නැත.',
        dscProductUnknown='මෙම බාර්කෝඩය විවෘත නිෂ්පාදන දත්ත සමුදායේ නැත. වෙළඳ නාමයෙන් සොයන්න.', dscBrandMatch='වෙළඳ නාමය ගැළපේ: ඇසුරුමේ HAC ලාංඡනය පරීක්ෂා කරන්න.',
        dscBrandNotListed='{brand} HAC ලැයිස්තුවේ නැත. එයින් හලාල් නොවන බවක් අදහස් නොවේ.', dscAltFor='{brand} අයත් කාණ්ඩයේම HAC සහතික කළ වෙළඳ නාම',
        dscAltPick='කාණ්ඩයක් තෝරන්න', dscAltCat='{cat} කාණ්ඩයේ HAC සහතික කළ වෙළඳ නාම', dscAltNone='මෙම කාණ්ඩයේ වෙනත් සහතික කළ වෙළඳ නාම තවම නැත.',
        dscLookupFailed='බාර්කෝඩ් සෙවීම දැන් ලබා ගත නොහැක.', dscCertifiedBrands='සහතික කළ වෙළඳ නාම', dscCancelledBrands='අවලංගු කළ වෙළඳ නාම', dscCancelledCompanies='අවලංගු කළ සමාගම්',
        dscRestNone='අපගේ පිටපතේ HAC සහතික කළ අවන්හල් තවම නැත.', dscProduct='නිෂ්පාදනය', dscFindAlt='විකල්පයක් සොයන්න', dscRestTitle='HAC සහතික කළ අවන්හල් ශාඛා',
        dscProductData='නිෂ්පාදන දත්ත: Open Food Facts (ODbL)', dscAll='සියලු HAC වෙළඳ නාම', dscAllCats='සියලු කාණ්ඩ', dscOnlyCancelled='HAC අවලංගු කළ', dscShowMore='තව පෙන්වන්න'),
}
assert set(STRINGS['en']) == set(STRINGS['ta']) == set(STRINGS['si'])

HAC_JS = r"""
// ---- v29: Discover = HAC directory (nightly mirror of hac.lk, read through ?api=hac) + the old More settings ----
var hac={data:null,loading:null,error:false,mode:'home',cam:null,timer:null,opened:false};
Object.assign(UI.en,__EN__);Object.assign(UI.ta,__TA__);Object.assign(UI.si,__SI__);
function hacFmt(k,vars){let s=u(k);for(const [a,b] of Object.entries(vars||{}))s=s.split('{'+a+'}').join(String(b));return s}
function hacCanon(s){return String(s??'').normalize('NFKC').toLowerCase().replace(/\(items excluded\)/g,'').replace(/[^\p{L}\p{N}]+/gu,'')}
function hacValid(d){return !!d&&d.format===1&&Array.isArray(d.brands)}
function hacPrepare(d){const brands=[];for(const b of d.brands){if(!b||typeof b.s!=='string'||!/^[a-z0-9][a-z0-9-]{0,119}$/.test(b.s)||typeof b.n!=='string'||!b.n)continue;
 const st=['certified','cancelled','unknown','delisted'].includes(b.st)?b.st:'unknown';
 const o=(Array.isArray(b.o)?b.o:[]).filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&x[0]).map(x=>{const lat=Number.isFinite(x[2])&&x[2]>=5.5&&x[2]<=10.2?x[2]:null,lng=Number.isFinite(x[3])&&x[3]>=79.3&&x[3]<=82.2?x[3]:null;return {name:x[0].slice(0,160),address:typeof x[1]==='string'?x[1].slice(0,240):'',lat:lat!=null&&lng!=null?lat:null,lng:lat!=null&&lng!=null?lng:null}});
 brands.push({slug:b.s,name:b.n.slice(0,160),company:typeof b.c==='string'?b.c.slice(0,200):'',status:st,cats:(Array.isArray(b.cat)?b.cat:[]).filter(c=>typeof c==='string'&&/^[a-z0-9-]{1,120}$/.test(c)),excluded:(Array.isArray(b.x)?b.x:[]).filter(c=>typeof c==='string').map(c=>c.slice(0,80)).slice(0,30),outlets:o,key:hacCanon(b.n),ckey:hacCanon(b.c)})}
 const cats={};if(d.categories&&typeof d.categories==='object')for(const [k,v] of Object.entries(d.categories))if(typeof v==='string')cats[k]=v.slice(0,80);
 return {brands,cats,synced:typeof d.synced_at==='string'?Date.parse(d.synced_at):NaN,changes:Array.isArray(d.changes)?d.changes.filter(x=>x&&typeof x.s==='string'&&typeof x.t==='string').slice(0,60):[]}}
async function hacLoad(force=false){if(hac.data&&!force&&hac.fresh)return hac.data;if(hac.loading)return hac.loading;
 let cached=null;try{const c=JSON.parse(localStorage.getItem('ml.hac.v1')||'null');if(c&&hacValid(c.d)&&Number.isFinite(c.t))cached=c}catch{}
 if(cached&&!hac.data)hac.data=hacPrepare(cached.d);
 if(cached&&!force&&Date.now()-cached.t<6*3600000){hac.fresh=true;return hac.data}
 hac.loading=(async()=>{try{const r=await fetch('?api=hac',{headers:{accept:'application/json'}});if(!r.ok)throw Error('hac '+r.status);const d=await r.json();if(!hacValid(d))throw Error('bad');hac.data=hacPrepare(d);hac.fresh=true;hac.error=false;try{localStorage.setItem('ml.hac.v1',JSON.stringify({t:Date.now(),d}))}catch{}}catch{hac.error=!hac.data}finally{hac.loading=null}return hac.data})();
 return hac.loading}
function hacStatus(t){const s=$('dscStatus');if(s)s.textContent=t||''}
function hacResults(nodes){const r=$('dscResults');if(r)r.replaceChildren(...nodes)}
function hacActive(id){['dscScan','dscRest','dscAlt'].forEach(x=>$(x)?.classList.toggle('on',x===id))}
function hacBadge(st){const m={certified:['ok','dscCertified'],cancelled:['bad','dscCancelled'],delisted:['bad','dscDelisted']}[st]||['warn','dscUnknown'];return safeElement('span','dsc-badge '+m[0],u(m[1]))}
function hacDist(o,pos){return pos&&o.lat!=null?geoKm(pos.lat,pos.lon,o.lat,o.lng):null}
function hacKm(km){return km==null?'':km<1?Math.round(km*1000)+' m':(km<10?km.toFixed(1):String(Math.round(km)))+' '+u('dscKm')}
function hacLink(text,href,cls=''){const a=safeElement('a',cls,text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a}
function hacOutletRow(o,pos){const row=safeElement('div','dsc-outlet'),t=safeElement('div','dsc-outlet-text');t.append(safeElement('strong','',o.name));if(o.address)t.append(safeElement('small','',o.address));row.append(t);
 const km=hacDist(o,pos),side=safeElement('div','dsc-outlet-side');if(km!=null)side.append(safeElement('span','dsc-km',hacKm(km)));if(o.lat!=null)side.append(hacLink(u('dscDirections'),navigateUrl(o.lat,o.lng,km),'dsc-dir'));row.append(side);return row}
function hacOutlets(b,pos,limit){const list=b.outlets.map(o=>({o,km:hacDist(o,pos)})).sort((x,y)=>(x.km??1e9)-(y.km??1e9)||x.o.name.localeCompare(y.o.name));
 const box=safeElement('div','dsc-outlets');box.append(safeElement('p','dsc-outlets-head',b.outlets.length+' '+u('dscOutlets')+(pos?' · '+u('dscNearest'):'')));
 list.slice(0,limit).forEach(x=>box.append(hacOutletRow(x.o,pos)));
 if(list.length>limit){const more=safeElement('button','dsc-more','+'+(list.length-limit));more.type='button';more.onclick=()=>box.replaceWith(hacOutlets(b,pos,list.length));box.append(more)}return box}
function hacCard(b){const c=safeElement('article','dsc-card'+(b.status==='certified'?'':' dsc-card-warn'));c.dataset.slug=b.slug;
 const top=safeElement('div','dsc-card-top'),nm=safeElement('div','dsc-name');nm.append(safeElement('strong','',b.name));if(b.company)nm.append(safeElement('small','',b.company));top.append(nm,hacBadge(b.status));c.append(top);
 const catNames=b.cats.map(s=>hac.data.cats[s]||s).slice(0,6);if(catNames.length)c.append(safeElement('p','dsc-cats',catNames.join(' · ')));
 if(b.excluded.length)c.append(safeElement('p','dsc-excl',u('dscExcluded')+' '+b.excluded.join(', ')));
 if(b.outlets.length)c.append(hacOutlets(b,usablePosition(),3));
 const links=safeElement('div','dsc-links');links.append(hacLink(u('dscViewHac'),'https://www.hac.lk/en/brand/'+b.slug));
 if(b.cats.length){const alt=safeElement('button','dsc-linkbtn',u('dscFindAlt'));alt.type='button';alt.onclick=()=>hacAlternatives(b);links.append(alt)}
 c.append(links);return c}
function hacSourceLine(){const el=$('dscSource');if(!el)return;el.replaceChildren();if(!hac.data)return;const d=hac.data;
 el.append(hacLink(u('dscSource'),'https://www.hac.lk/en/certified-brands/consumer'));
 const listed=d.brands.filter(b=>b.status!=='delisted'),outlets=listed.reduce((n,b)=>n+b.outlets.length,0);
 el.append(document.createTextNode(' · '+hacFmt('dscCount',{b:listed.length,o:outlets})));
 if(Number.isFinite(d.synced)){let when='';try{when=new Intl.DateTimeFormat(state.lang==='en'?'en-GB':state.lang+'-LK',{day:'numeric',month:'short',timeZone:'Asia/Colombo'}).format(new Date(d.synced))}catch{}el.append(document.createTextNode(' · '+u('dscUpdated')+' '+when));if(Date.now()-d.synced>3*86400000)el.append(safeElement('strong','dsc-stale',' '+u('dscStale')))}}
function hacPaint(){if(typeof hac==='undefined'||!hac)return;const i=$('dscInput');if(i){i.placeholder=u('dscPlaceholder');i.setAttribute('aria-label',u('dscPlaceholder'))}hacSourceLine();if(hac.mode==='home'&&hac.data&&hac.paintedLang!==state.lang)hacHome()}
async function hacOpen(){if(hac.opened&&hac.data)return;hac.opened=true;if(!hac.data)hacStatus(u('dscLoading'));await hacLoad();if(hac.mode==='home'||!hac.data)hacStatus(hac.data?'':u('dscUnavailable'));hacSourceLine();if(hac.mode==='home')hacHome()}
function hacHome(){hac.mode='home';hac.paintedLang=state.lang;hacActive('');if(!hac.data){hacResults([]);return}const nodes=[];
 const ch=hac.data.changes.filter(x=>['added','status','delisted','relisted'].includes(x.t)).slice(0,8);
 if(ch.length){const box=safeElement('div','dsc-recent');box.append(safeElement('h3','',u('dscRecent')));
  for(const x of ch){const b=hac.data.brands.find(y=>y.slug===x.s);if(!b)continue;const label=x.t==='delisted'?u('dscRemoved'):x.t==='status'?(x.v==='cancelled'?u('dscNowCancelled'):x.v==='certified'?u('dscCertified'):u('dscUnknown')):u('dscAdded');
   const row=safeElement('button','dsc-recent-row');row.type='button';row.append(safeElement('span','',b.name),safeElement('small','',label));row.onclick=()=>{hac.mode='search';hacResults([hacCard(b)])};box.append(row)}
  if(box.childElementCount>1)nodes.push(box)}
 nodes.push(hacBrowse());hacResults(nodes)}
function hacBrowse(){const d=hac.data,box=safeElement('div','dsc-card dsc-browse');box.append(safeElement('h3','',u('dscAll')+' ('+d.brands.filter(b=>b.status!=='delisted').length+')'));
 const sel=document.createElement('select');sel.className='dsc-select';sel.setAttribute('aria-label',u('dscAllCats'));const add=(v,t)=>{const o=document.createElement('option');o.value=v;o.textContent=t;sel.append(o)};add('',u('dscAllCats'));add('__cancelled',u('dscOnlyCancelled'));
 const used=new Set();d.brands.forEach(b=>b.cats.forEach(c=>used.add(c)));[...used].map(c=>[c,d.cats[c]||c]).sort((a,b)=>a[1].localeCompare(b[1])).forEach(([v,t])=>add(v,t));sel.value=hac.browseCat||'';
 const list=safeElement('div','dsc-rows');let shown=0;
 const pick=()=>d.brands.filter(b=>b.status!=='delisted'&&(!sel.value||(sel.value==='__cancelled'?b.status==='cancelled':b.cats.includes(sel.value)))).sort((a,b)=>a.name.localeCompare(b.name));
 const more=safeElement('button','dsc-more',u('dscShowMore'));more.type='button';
 const render=(reset)=>{const all=pick();if(reset){list.replaceChildren();shown=0}for(const b of all.slice(shown,shown+60)){const row=safeElement('button','dsc-row');row.type='button';const t=safeElement('span','dsc-row-text');t.append(safeElement('strong','',b.name));if(b.company)t.append(safeElement('small','',b.company));row.append(t,hacBadge(b.status));row.onclick=()=>row.replaceWith(hacCard(b));list.append(row)}shown=Math.min(all.length,shown+60);more.hidden=shown>=all.length;more.textContent=u('dscShowMore')+' ('+(all.length-shown)+')'};
 sel.onchange=()=>{hac.browseCat=sel.value;render(true)};more.onclick=()=>render(false);box.append(sel,list,more);render(true);return box}
function hacSearchBrands(q){const k=hacCanon(q);if(k.length<2||!hac.data)return [];const score=b=>b.key===k?0:b.key.startsWith(k)?1:b.key.includes(k)?2:b.ckey.includes(k)?3:9;
 return hac.data.brands.map(b=>[score(b),b]).filter(x=>x[0]<9).sort((a,b)=>a[0]-b[0]||(a[1].status==='delisted')-(b[1].status==='delisted')||a[1].name.localeCompare(b[1].name)).slice(0,30).map(x=>x[1])}
async function hacSearch(){const q=($('dscInput').value||'').trim();if(!q)return;hacActive('');await hacLoad();if(!hac.data){hacStatus(u('dscUnavailable'));return}
 if(/^\d{8,14}$/.test(q))return hacBarcode(q);
 hac.mode='search';const found=hacSearchBrands(q);hacStatus('');hacResults(found.length?found.map(hacCard):[safeElement('p','dsc-empty',u('dscNoMatch'))])}
function hacBarcodeValid(code){if(!/^\d+$/.test(code)||![8,12,13,14].includes(code.length))return false;let sum=0;for(let i=code.length-2,j=0;i>=0;i--,j++)sum+=Number(code[i])*(j%2?1:3);return (10-sum%10)%10===Number(code.at(-1))}
function hacMatchBrand(text){const k=hacCanon(text);if(k.length<2||!hac.data)return null;const live=hac.data.brands;const exact=live.find(b=>b.key===k);if(exact)return exact;
 return live.filter(b=>b.key.length>=4&&k.includes(b.key)).sort((a,b)=>b.key.length-a.key.length)[0]||null}
async function hacBarcode(code){hac.mode='barcode';hacActive('dscScan');if(!hacBarcodeValid(code)){hacStatus(u('dscBadBarcode'));hacResults([]);return}
 hacStatus(u('dscLoading'));let item=null;
 try{const r=await fetch('?api=lookup',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind:'product',q:code})});if(!r.ok)throw Error('lookup');const j=await r.json();item=Array.isArray(j.items)?j.items[0]:null}
 catch{hacStatus(u('dscLookupFailed'));hacResults([]);return}
 if(hac.mode!=='barcode')return;hacStatus('');
 if(!item||typeof item.name!=='string'||!item.name){hacResults([safeElement('p','dsc-empty',u('dscProductUnknown'))]);return}
 const brandText=typeof item.brand==='string'?item.brand.split(',')[0].trim().slice(0,100):'';
 const prod=safeElement('div','dsc-product');prod.append(safeElement('small','',u('dscProduct')+' · '+code),safeElement('strong','',item.name.slice(0,160)));if(brandText)prod.append(safeElement('span','',brandText));
 const src=item.external_catalog?.source_url;if(typeof src==='string'&&src.startsWith('https://world.openfoodfacts.org/'))prod.append(hacLink(u('dscProductData'),src));
 const hit=hacMatchBrand(brandText)||hacMatchBrand(item.name);const nodes=[prod];
 if(hit)nodes.push(safeElement('p','dsc-note',u('dscBrandMatch')),hacCard(hit));
 else{nodes.push(safeElement('p','dsc-empty',hacFmt('dscBrandNotListed',{brand:brandText||item.name.slice(0,60)})));const alt=safeElement('button','dsc-linkbtn',u('dscFindAlt'));alt.type='button';alt.onclick=()=>hacAlternatives(null);nodes.push(alt)}
 hacResults(nodes)}
async function hacRestaurants(){hac.mode='rest';hacActive('dscRest');hacStopCamera();if(!hac.data)hacStatus(u('dscLoading'));await hacLoad();if(hac.mode!=='rest')return;if(!hac.data){hacStatus(u('dscUnavailable'));return}
 let pos=usablePosition();hacRenderRest(pos);
 if(!pos){hacStatus(u('dscNeedLocation'));startGps(true);for(let i=0;i<30&&!pos;i++){await new Promise(r=>setTimeout(r,500));if(hac.mode!=='rest')return;pos=usablePosition()}if(pos){hacStatus('');hacRenderRest(pos)}}else hacStatus('')}
function hacRenderRest(pos){const rows=[];for(const b of hac.data.brands){if(b.status!=='certified'||!b.cats.includes('restaurants'))continue;for(const o of b.outlets)rows.push({b,o,km:hacDist(o,pos)})}
 if(!rows.length){hacResults([safeElement('p','dsc-empty',u('dscRestNone'))]);return}
 rows.sort((x,y)=>(x.km??1e9)-(y.km??1e9)||x.b.name.localeCompare(y.b.name)||x.o.name.localeCompare(y.o.name));
 const box=safeElement('div','dsc-card');box.append(safeElement('h3','',u('dscRestTitle')));const limit=pos?25:200;
 for(const r of rows.slice(0,limit)){const row=hacOutletRow(r.o,pos),t=row.querySelector('.dsc-outlet-text');t.prepend(safeElement('span','dsc-brand',r.b.name.replace(/\s*\(items excluded\)/i,'')));if(r.b.excluded.length)t.append(safeElement('small','dsc-excl',u('dscExcluded')+' '+r.b.excluded.join(', ')));box.append(row)}
 if(rows.length>limit){const more=safeElement('button','dsc-more','+'+(rows.length-limit));more.type='button';more.onclick=()=>{for(const r of rows.slice(limit)){const row=hacOutletRow(r.o,pos);row.querySelector('.dsc-outlet-text').prepend(safeElement('span','dsc-brand',r.b.name));box.insertBefore(row,more)}more.remove()};box.append(more)}
 hacResults([box])}
async function hacAlternatives(brand){hac.mode='alt';hacActive('dscAlt');hacStopCamera();await hacLoad();if(hac.mode!=='alt')return;if(!hac.data){hacStatus(u('dscUnavailable'));return}
 if(brand===undefined){const q=($('dscInput').value||'').trim();brand=q&&!/^\d+$/.test(q)?(hacMatchBrand(q)||hacSearchBrands(q)[0]||null):null}
 hacStatus('');const d=hac.data;const sel=document.createElement('select');sel.className='dsc-select';sel.setAttribute('aria-label',u('dscAltPick'));
 const o0=document.createElement('option');o0.value='';o0.textContent=u('dscAltPick');sel.append(o0);
 const used=new Set();d.brands.forEach(b=>{if(b.status==='certified')b.cats.forEach(c=>used.add(c))});
 [...used].map(s=>[s,d.cats[s]||s]).sort((a,b)=>a[1].localeCompare(b[1])).forEach(([s,n])=>{const o=document.createElement('option');o.value=s;o.textContent=n;sel.append(o)});
 const list=safeElement('div','dsc-alt-list');
 const show=(cats,title)=>{const hits=d.brands.filter(b=>b.status==='certified'&&(!brand||b.slug!==brand.slug)&&b.cats.some(c=>cats.includes(c))).sort((a,b)=>b.cats.filter(c=>cats.includes(c)).length-a.cats.filter(c=>cats.includes(c)).length||a.name.localeCompare(b.name)).slice(0,40);
  list.replaceChildren(safeElement('h3','',title),...(hits.length?hits.map(hacCard):[safeElement('p','dsc-empty',u('dscAltNone'))]))};
 sel.onchange=()=>{if(sel.value)show([sel.value],hacFmt('dscAltCat',{cat:d.cats[sel.value]||sel.value}))};
 hacResults([sel,list]);
 if(brand&&brand.cats.length){const main=brand.cats.filter(c=>c!=='restaurants'),cats=main.length?main:brand.cats;if(cats.length===1)sel.value=cats[0];show(cats,hacFmt('dscAltFor',{brand:brand.name}))}}
async function hacScan(){hacStopCamera();hac.mode='scan';hacActive('dscScan');hacResults([]);
 if(!('BarcodeDetector' in window)||!navigator.mediaDevices?.getUserMedia){hacStatus(u('dscScanUnsupported'));$('dscInput').focus();return}
 let det;try{let fm=[];try{fm=await BarcodeDetector.getSupportedFormats()}catch{}const want=['ean_13','ean_8','upc_a','upc_e'].filter(f=>!fm.length||fm.includes(f));det=new BarcodeDetector({formats:want.length?want:['ean_13']})}catch{hacStatus(u('dscScanUnsupported'));return}
 let stream;try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})}catch{hacStatus(u('dscCameraDenied'));return}
 if(hac.mode!=='scan'){stream.getTracks().forEach(t=>t.stop());return}
 const v=$('dscVideo');v.srcObject=stream;$('dscScanner').hidden=false;hac.cam=stream;hacStatus(u('dscScanning'));try{await v.play()}catch{}
 const step=async()=>{if(hac.cam!==stream)return;try{const codes=await det.detect(v);const c=codes.map(x=>String(x.rawValue||'')).find(x=>/^\d{8,14}$/.test(x)&&hacBarcodeValid(x));if(c){hacStopCamera();$('dscInput').value=c;await hacLoad();hacBarcode(c);return}}catch{}hac.timer=setTimeout(step,350)};step()}
function hacStopCamera(){if(typeof hac==='undefined'||!hac)return;clearTimeout(hac.timer);if(hac.cam){hac.cam.getTracks().forEach(t=>t.stop());hac.cam=null}const s=$('dscScanner');if(s)s.hidden=true;const v=$('dscVideo');if(v)v.srcObject=null}
$('dscScan').onclick=hacScan;$('dscRest').onclick=hacRestaurants;$('dscAlt').onclick=()=>hacAlternatives(undefined);$('dscGo').onclick=hacSearch;
$('dscInput').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();hacSearch()}});
$('dscScanStop').onclick=()=>{hacStopCamera();hac.mode='home';hacStatus('');hacHome()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)hacStopCamera()});
"""
js = HAC_JS
for lang in ('en', 'ta', 'si'):
    js = js.replace('__' + lang.upper() + '__', json.dumps(STRINGS[lang], ensure_ascii=False))
assert '</script' not in js.lower() and '__EN__' not in js
swap("document.querySelectorAll('.nav-button').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));",
     js + "document.querySelectorAll('.nav-button').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));")

# ---------------------------------------------------------------- server: ?api=hac
HAC_SERVER = r'''let hacMemo=null;
async function hacDirectory(){if(hacMemo&&Date.now()-hacMemo.t<600000)return hacMemo.d;
 const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_ANON_KEY");if(!base||!key)throw Error("Missing public gateway");
 const r=await fetch(new URL("/rest/v1/rpc/hac_directory_public",base),{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json",accept:"application/json"},body:"{}",signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error("hac directory "+r.status);
 const d=await r.json();if(!d||typeof d!=="object"||d.format!==1||!Array.isArray(d.brands))throw Error("Invalid hac directory");
 hacMemo={t:Date.now(),d};return d;}
'''
sswap('Deno.serve(async req=>{', HAC_SERVER + 'Deno.serve(async req=>{')
sswap(' if(u.searchParams.get("api")==="settings"){',
      ''' if(u.searchParams.get("api")==="hac"){
  if(req.method!=="GET"&&req.method!=="HEAD")return send({error:"Read-only directory"},405);
  let d=null;try{d=await hacDirectory();}catch{d=hacMemo?.d||null;}
  if(!d)return send({available:false,error:"HAC directory not available yet"},503);
  return new Response(req.method==="HEAD"?null:JSON.stringify(d),{headers:{...payloadHeaders,"cache-control":"public,max-age=900,stale-while-revalidate=3600"}});
 }
 if(u.searchParams.get("api")==="settings"){''')

# ---------------------------------------------------------------- write
m2 = re.search(r'const salahHtml=(".*");\n', base)
assert json.loads(m2.group(1)) == json.loads(m.group(1))
base = base[:m2.start(1)] + json.dumps(h, ensure_ascii=False) + base[m2.end(1):]
assert base.count('const salahHtml=') == 1
Path('release/index.ts').write_text(base)
Path('app/snapshots/live-v29.html').write_text(h)
Path('app/snapshots/live-v29.mjs').write_text(re.findall(r'<script(?: [^>]*)?>(.*?)</script>', h, re.S)[-1])
print('v29 written: index.ts', len(base), 'html', len(h))
