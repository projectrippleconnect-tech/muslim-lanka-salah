// ---- v56: boycott check in Discover. Data from ?api=boycott (named sources, their own levels and words, ownership chains with
// evidence, and who runs a brand in Sri Lanka). The app never gives its own verdict: every label names its source and date, and
// "not found" never means "safe". Matching is by brand name and is shown as such.
var bc={data:null,loading:null,idx:null,fresh:false,error:false};
Object.assign(UI.en,{bcTitle:'Boycott check',bc_bds_consumer:'BDS consumer boycott target',bc_bds_consumer_d:'BDS calls for a complete boycott.',bc_bds_organic:'Grassroots boycott supported by BDS',bc_bds_organic_d:'BDS did not start this boycott but supports it.',bc_bds_pressure:'BDS pressure target',bc_bds_pressure_d:'BDS asks for a boycott where reasonable alternatives exist, and other pressure.',bc_bds_campaign:'BDS campaign target',bc_bds_campaign_d:'A company BDS campaigns against. Not a shop product.',bc_un_database:'Listed in the UN settlements database',bc_un_database_d:'A research listing, not a boycott call.',bc_research:'Listed by researchers',bc_research_d:'A research listing, not a boycott call.',bcNone:'Not on the boycott lists we track',bcNoneD:'That is not a guarantee. Sources checked: {src}.',bcVia:'via owner {owner}',bcMatched:'Matched by name: {name}',bcWhy:'Why? Source and connection',bcSourceSays:'In the source\'s words',bcRead:'Read the source',bcPublished:'Published {d}',bcChecked:'Checked {d}',bcChain:'Connection',bcEvidence:'Evidence',rel_owned_by:'Owner',rel_subsidiary_of:'Parent company',rel_licensed_from:'Made under licence from',rel_made_by:'Made by',rel_franchise_of:'Franchise of',bcInLk:'In Sri Lanka',bcAsOf:'as of {d}',bcSameOwner:'Same owner ({owner}) also owns {brand}: {level}',bcOwns:'{owner} owns {brand}: {level}',bcItselfNot:'{name} itself is not on these lists.',bc729:'Barcode registered in Israel',bc729D:'Barcodes starting with 729 are issued by GS1 Israel. The company that registered it is usually in Israel, but the product may be made elsewhere. Check the label for the country of origin.',bcGs1:'GS1 barcode prefixes',bcList:'BDS boycott list',bcListNote:'From the {src}, published {d}, checked {c}. Tap a name for the reason and source.',bcUnavailable:'Boycott data is not available right now.',bcEnglish:'Source text is in English.'});
Object.assign(UI.ta,{bcTitle:'புறக்கணிப்பு சரிபார்ப்பு',bc_bds_consumer:'BDS நுகர்வோர் புறக்கணிப்பு இலக்கு',bc_bds_consumer_d:'BDS முழுமையான புறக்கணிப்புக்கு அழைக்கிறது.',bc_bds_organic:'BDS ஆதரிக்கும் மக்கள் புறக்கணிப்பு',bc_bds_organic_d:'BDS இதைத் தொடங்கவில்லை, ஆனால் ஆதரிக்கிறது.',bc_bds_pressure:'BDS அழுத்த இலக்கு',bc_bds_pressure_d:'நியாயமான மாற்று இருக்கும் இடங்களில் புறக்கணிக்கவும், பிற அழுத்தம் தரவும் BDS கேட்கிறது.',bc_bds_campaign:'BDS பிரச்சார இலக்கு',bc_bds_campaign_d:'BDS எதிர்த்துப் பிரச்சாரம் செய்யும் நிறுவனம். கடைப் பொருள் அல்ல.',bc_un_database:'ஐ.நா. குடியேற்றத் தரவுத்தளத்தில் உள்ளது',bc_un_database_d:'ஆய்வுப் பட்டியல், புறக்கணிப்பு அழைப்பு அல்ல.',bc_research:'ஆய்வாளர்களின் பட்டியலில் உள்ளது',bc_research_d:'ஆய்வுப் பட்டியல், புறக்கணிப்பு அழைப்பு அல்ல.',bcNone:'நாங்கள் கண்காணிக்கும் புறக்கணிப்புப் பட்டியல்களில் இல்லை',bcNoneD:'இது உத்தரவாதம் அல்ல. சரிபார்த்த மூலங்கள்: {src}.',bcVia:'உரிமையாளர் {owner} மூலம்',bcMatched:'பெயரால் பொருந்தியது: {name}',bcWhy:'ஏன்? மூலமும் தொடர்பும்',bcSourceSays:'மூலத்தின் சொற்களில்',bcRead:'மூலத்தைப் படிக்க',bcPublished:'வெளியீடு {d}',bcChecked:'சரிபார்த்தது {d}',bcChain:'தொடர்பு',bcEvidence:'ஆதாரம்',rel_owned_by:'உரிமையாளர்',rel_subsidiary_of:'தாய் நிறுவனம்',rel_licensed_from:'உரிமத்தின் கீழ் தயாரிப்பு',rel_made_by:'தயாரிப்பவர்',rel_franchise_of:'உரிமை வழங்குநர்',bcInLk:'இலங்கையில்',bcAsOf:'{d} நிலவரப்படி',bcSameOwner:'அதே உரிமையாளர் ({owner}) {brand} ஐயும் வைத்திருக்கிறது: {level}',bcOwns:'{owner} நிறுவனம் {brand} ஐ வைத்திருக்கிறது: {level}',bcItselfNot:'{name} இந்தப் பட்டியல்களில் இல்லை.',bc729:'இஸ்ரேலில் பதிவுசெய்யப்பட்ட பார்கோடு',bc729D:'729 இல் தொடங்கும் பார்கோடுகளை GS1 இஸ்ரேல் வழங்குகிறது. பதிவுசெய்த நிறுவனம் பொதுவாக இஸ்ரேலில் இருக்கும், ஆனால் பொருள் வேறு இடத்தில் தயாரிக்கப்பட்டிருக்கலாம். தயாரிப்பு நாட்டைப் பொதியில் பார்க்கவும்.',bcGs1:'GS1 பார்கோடு முன்னொட்டுகள்',bcList:'BDS புறக்கணிப்புப் பட்டியல்',bcListNote:'{src}, வெளியீடு {d}, சரிபார்த்தது {c}. காரணமும் மூலமும் காண ஒரு பெயரைத் தட்டவும்.',bcUnavailable:'புறக்கணிப்புத் தகவல் இப்போது கிடைக்கவில்லை.',bcEnglish:'மூல உரை ஆங்கிலத்தில் உள்ளது.'});
Object.assign(UI.si,{bcTitle:'වර්ජන පරීක්ෂාව',bc_bds_consumer:'BDS පාරිභෝගික වර්ජන ඉලක්කය',bc_bds_consumer_d:'BDS සම්පූර්ණ වර්ජනයකට කැඳවයි.',bc_bds_organic:'BDS සහාය දක්වන ජනතා වර්ජනය',bc_bds_organic_d:'BDS මෙය ආරම්භ නොකළ නමුත් සහාය දක්වයි.',bc_bds_pressure:'BDS පීඩන ඉලක්කය',bc_bds_pressure_d:'සාධාරණ විකල්ප ඇති තැන්වල වර්ජනය කිරීමට සහ වෙනත් පීඩන යෙදීමට BDS ඉල්ලයි.',bc_bds_campaign:'BDS ව්‍යාපාර ඉලක්කය',bc_bds_campaign_d:'BDS විරුද්ධව ව්‍යාපාර කරන සමාගමකි. කඩයේ භාණ්ඩයක් නොවේ.',bc_un_database:'එ.ජා. ජනාවාස දත්ත ගබඩාවේ ඇත',bc_un_database_d:'පර්යේෂණ ලැයිස්තුවකි, වර්ජන කැඳවීමක් නොවේ.',bc_research:'පර්යේෂකයන්ගේ ලැයිස්තුවේ ඇත',bc_research_d:'පර්යේෂණ ලැයිස්තුවකි, වර්ජන කැඳවීමක් නොවේ.',bcNone:'අප නිරීක්ෂණය කරන වර්ජන ලැයිස්තුවල නැත',bcNoneD:'මෙය සහතිකයක් නොවේ. පරීක්ෂා කළ මූලාශ්‍ර: {src}.',bcVia:'හිමිකරු {owner} හරහා',bcMatched:'නමින් ගැළපුණි: {name}',bcWhy:'ඇයි? මූලාශ්‍රය සහ සම්බන්ධය',bcSourceSays:'මූලාශ්‍රයේ වචනවලින්',bcRead:'මූලාශ්‍රය කියවන්න',bcPublished:'ප්‍රකාශිත {d}',bcChecked:'පරීක්ෂා කළේ {d}',bcChain:'සම්බන්ධය',bcEvidence:'සාක්ෂි',rel_owned_by:'හිමිකරු',rel_subsidiary_of:'මව් සමාගම',rel_licensed_from:'බලපත්‍රය යටතේ නිපදවන්නේ',rel_made_by:'නිෂ්පාදකයා',rel_franchise_of:'ෆ්‍රැන්චයිස් දෙන්නා',bcInLk:'ශ්‍රී ලංකාවේ',bcAsOf:'{d} වන විට',bcSameOwner:'එම හිමිකරු ({owner}) {brand} ද හිමි කර ගනී: {level}',bcOwns:'{owner} සතුව {brand} ඇත: {level}',bcItselfNot:'{name} මෙම ලැයිස්තුවල නැත.',bc729:'ඊශ්‍රායලයේ ලියාපදිංචි බාර්කෝඩය',bc729D:'729 න් ආරම්භ වන බාර්කෝඩ GS1 ඊශ්‍රායලය නිකුත් කරයි. ලියාපදිංචි කළ සමාගම සාමාන්‍යයෙන් ඊශ්‍රායලයේ වුවද, භාණ්ඩය වෙනත් රටක නිපදවා තිබිය හැක. නිෂ්පාදිත රට ඇසුරුමෙන් බලන්න.',bcGs1:'GS1 බාර්කෝඩ් උපසර්ග',bcList:'BDS වර්ජන ලැයිස්තුව',bcListNote:'{src}, ප්‍රකාශිත {d}, පරීක්ෂා කළේ {c}. හේතුව සහ මූලාශ්‍රය බැලීමට නමක් තට්ටු කරන්න.',bcUnavailable:'වර්ජන තොරතුරු දැන් ලබා ගත නොහැක.',bcEnglish:'මූලාශ්‍ර පාඨය ඉංග්‍රීසියෙන් ඇත.'});
Object.assign(UI.en,{"vTitle": "Scan result", "vBoycott": "Boycott", "vHalal": "Halal (HAC)", "v_bds_consumer": "BDS: Boycott", "v_bds_pressure": "BDS: Avoid where you can", "v_bds_organic": "BDS supports boycott", "v_bds_campaign": "BDS campaign target", "v_un_database": "In UN database", "v_research": "Listed by researchers", "vNone": "Not on BDS lists", "vNoneSub": "Not a guarantee", "vUnknown": "Not checked", "v729": "Israeli barcode prefix", "v729Sub": "Check the label for the country", "vViaSub": "via owner {owner}", "vOwnSub": "listed itself", "hCert": "HAC certified", "hCancel": "HAC cancelled", "hDelisted": "Removed from HAC list", "hNone": "Not in HAC list", "hNoneSub": "Not certified by HAC as far as we know", "hCertSub": "Brand match", "lk_sold": "Sold in Sri Lanka", "lk_online": "Used online in Sri Lanka", "lk_not_sold": "Not sold in Sri Lanka", "bcLkFirst": "In Sri Lanka", "bcLkOther": "Not known in Sri Lanka", "bcLkNot": "Not sold in Sri Lanka"});
Object.assign(UI.ta,{"vTitle": "ஸ்கேன் முடிவு", "vBoycott": "புறக்கணிப்பு", "vHalal": "ஹலால் (HAC)", "v_bds_consumer": "BDS: புறக்கணிக்கவும்", "v_bds_pressure": "BDS: முடிந்தவரை தவிர்க்கவும்", "v_bds_organic": "BDS புறக்கணிப்பை ஆதரிக்கிறது", "v_bds_campaign": "BDS பிரச்சார இலக்கு", "v_un_database": "ஐ.நா. தரவுத்தளத்தில்", "v_research": "ஆய்வாளர் பட்டியலில்", "vNone": "BDS பட்டியலில் இல்லை", "vNoneSub": "உத்தரவாதம் அல்ல", "vUnknown": "சரிபார்க்கவில்லை", "v729": "இஸ்ரேலிய பார்கோடு முன்னொட்டு", "v729Sub": "நாட்டை லேபிளில் பார்க்கவும்", "vViaSub": "உரிமையாளர் {owner} மூலம்", "vOwnSub": "நேரடியாகப் பட்டியலில்", "hCert": "HAC சான்றிதழ் உண்டு", "hCancel": "HAC ரத்து செய்தது", "hDelisted": "HAC பட்டியலிலிருந்து நீக்கப்பட்டது", "hNone": "HAC பட்டியலில் இல்லை", "hNoneSub": "எமக்குத் தெரிந்தவரை HAC சான்றிதழ் இல்லை", "hCertSub": "பிராண்ட் பொருத்தம்", "lk_sold": "இலங்கையில் விற்கப்படுகிறது", "lk_online": "இலங்கையில் ஆன்லைனில் பயன்படுகிறது", "lk_not_sold": "இலங்கையில் விற்கப்படுவதில்லை", "bcLkFirst": "இலங்கையில்", "bcLkOther": "இலங்கையில் இருப்பது தெரியவில்லை", "bcLkNot": "இலங்கையில் விற்கப்படுவதில்லை"});
Object.assign(UI.si,{"vTitle": "ස්කෑන් ප්‍රතිඵලය", "vBoycott": "වර්ජනය", "vHalal": "හලාල් (HAC)", "v_bds_consumer": "BDS: වර්ජනය කරන්න", "v_bds_pressure": "BDS: හැකි තරම් වළකින්න", "v_bds_organic": "BDS වර්ජනයට සහාය දක්වයි", "v_bds_campaign": "BDS ව්‍යාපාර ඉලක්කය", "v_un_database": "එ.ජා. දත්ත ගබඩාවේ", "v_research": "පර්යේෂක ලැයිස්තුවේ", "vNone": "BDS ලැයිස්තුවල නැත", "vNoneSub": "සහතිකයක් නොවේ", "vUnknown": "පරීක්ෂා නොකළා", "v729": "ඊශ්‍රායල බාර්කෝඩ් උපසර්ගය", "v729Sub": "රට ලේබලයෙන් බලන්න", "vViaSub": "හිමිකරු {owner} හරහා", "vOwnSub": "සෘජුවම ලැයිස්තුගත", "hCert": "HAC සහතිකය ඇත", "hCancel": "HAC අවලංගු කළා", "hDelisted": "HAC ලැයිස්තුවෙන් ඉවත් කළා", "hNone": "HAC ලැයිස්තුවේ නැත", "hNoneSub": "අප දන්නා තරමින් HAC සහතිකය නැත", "hCertSub": "වෙළඳ නාම ගැළපීම", "lk_sold": "ශ්‍රී ලංකාවේ විකිණේ", "lk_online": "ශ්‍රී ලංකාවේ මාර්ගගතව භාවිත වේ", "lk_not_sold": "ශ්‍රී ලංකාවේ විකිණෙන්නේ නැත", "bcLkFirst": "ශ්‍රී ලංකාවේ", "bcLkOther": "ශ්‍රී ලංකාවේ ඇති බව නොදනී", "bcLkNot": "ශ්‍රී ලංකාවේ විකිණෙන්නේ නැත"});
Object.assign(UI.en,{"bcAlt": "Local HAC-certified alternatives", "bcReport": "Report a missing brand or a mistake", "bcRKind": "What is it?", "bcR_missing": "This brand should be on the list", "bcR_wrong": "Something here is wrong", "bcR_outdated": "This is out of date", "bcR_other": "Something else", "bcRNote": "Details (optional, no personal information)", "bcRSend": "Send", "bcRThanks": "Thank you. A person will check it before anything changes.", "bcRSame": "You already sent this one.", "bcRMany": "You have sent many reports today. Please try tomorrow.", "bcRFail": "Could not send. Please try again later.", "bcChanged": "Changes to brands you checked", "bcChangedNew": "{name}: now {level}", "bcChangedGone": "{name}: no longer on the list", "bcChangedOk": "OK"});
Object.assign(UI.ta,{"bcAlt": "உள்ளூர் HAC சான்றிதழ் பெற்ற மாற்றுகள்", "bcReport": "விடுபட்ட பிராண்ட் அல்லது தவறைத் தெரிவிக்கவும்", "bcRKind": "இது என்ன?", "bcR_missing": "இந்த பிராண்ட் பட்டியலில் இருக்க வேண்டும்", "bcR_wrong": "இங்கே ஏதோ தவறு", "bcR_outdated": "இது பழையது", "bcR_other": "வேறு ஏதாவது", "bcRNote": "விவரம் (விருப்பம், தனிப்பட்ட தகவல் வேண்டாம்)", "bcRSend": "அனுப்பு", "bcRThanks": "நன்றி. எதையும் மாற்றும் முன் ஒருவர் சரிபார்ப்பார்.", "bcRSame": "இதை ஏற்கனவே அனுப்பியுள்ளீர்கள்.", "bcRMany": "இன்று பல அறிக்கைகள் அனுப்பியுள்ளீர்கள். நாளை முயற்சிக்கவும்.", "bcRFail": "அனுப்ப முடியவில்லை. பின்னர் முயற்சிக்கவும்.", "bcChanged": "நீங்கள் பார்த்த பிராண்ட்களில் மாற்றங்கள்", "bcChangedNew": "{name}: இப்போது {level}", "bcChangedGone": "{name}: இனி பட்டியலில் இல்லை", "bcChangedOk": "சரி"});
Object.assign(UI.si,{"bcAlt": "දේශීය HAC සහතික විකල්ප", "bcReport": "අතුරුදන් වෙළඳ නාමයක් හෝ වැරැද්දක් වාර්තා කරන්න", "bcRKind": "මෙය කුමක්ද?", "bcR_missing": "මෙම වෙළඳ නාමය ලැයිස්තුවේ තිබිය යුතුයි", "bcR_wrong": "මෙහි යමක් වැරදියි", "bcR_outdated": "මෙය යල් පැන ගොසිනි", "bcR_other": "වෙනත් දෙයක්", "bcRNote": "විස්තර (අත්‍යවශ්‍ය නැත, පුද්ගලික තොරතුරු එපා)", "bcRSend": "යවන්න", "bcRThanks": "ස්තූතියි. කිසිවක් වෙනස් කිරීමට පෙර කෙනෙක් පරීක්ෂා කරනු ඇත.", "bcRSame": "ඔබ මෙය දැනටමත් යවා ඇත.", "bcRMany": "ඔබ අද වාර්තා බොහොමයක් යවා ඇත. හෙට උත්සාහ කරන්න.", "bcRFail": "යැවිය නොහැකි විය. පසුව උත්සාහ කරන්න.", "bcChanged": "ඔබ පරීක්ෂා කළ වෙළඳ නාමවල වෙනස්කම්", "bcChangedNew": "{name}: දැන් {level}", "bcChangedGone": "{name}: තවදුරටත් ලැයිස්තුවේ නැත", "bcChangedOk": "හරි"});
const BC_ORDER=['bds_consumer','bds_pressure','bds_organic','bds_campaign','un_database','research'];
const BC_REL=['owned_by','subsidiary_of','licensed_from','franchise_of','made_by'];
function bcFmt(k,vars){let s=u(k);for(const [a,b] of Object.entries(vars||{}))s=s.split('{'+a+'}').join(String(b));return s}
function bcDate(d){const t=Date.parse(d);if(!Number.isFinite(t))return '';try{return new Intl.DateTimeFormat(state.lang==='en'?'en-GB':state.lang+'-LK',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(t))}catch{return String(d).slice(0,10)}}
function bcHttps(x){return typeof x==='string'&&/^https:\/\/[^\s]+$/.test(x)&&x.length<400}
function bcValid(d){return !!d&&d.format===1&&Array.isArray(d.entities)&&Array.isArray(d.listings)&&Array.isArray(d.links)&&Array.isArray(d.sources)}
// Words, lower case, punctuation as spaces: matching is on whole words, so "Intel" never matches "intelligent".
function bcWords(s){return ' '+String(s??'').normalize('NFKC').toLowerCase().replace(/['’`]/g,'').replace(/[^\p{L}\p{N}+]+/gu,' ').trim()+' '}
function bcIndex(d){const ent=new Map(),alias=[],up=new Map(),down=new Map(),lists=new Map(),ops=new Map(),src=new Map();
 for(const s of d.sources)if(s&&typeof s.key==='string'&&bcHttps(s.url))src.set(s.key,s);
 for(const e of d.entities){if(!e||typeof e.key!=='string'||typeof e.name!=='string')continue;ent.set(e.key,e);
  for(const a of [e.name,...(Array.isArray(e.aliases)?e.aliases:[])]){const w=bcWords(a);if(w.trim().length>=2)alias.push({w,len:w.trim().replace(/ /g,'').length,key:e.key,text:a})}}
 alias.sort((a,b)=>b.len-a.len);
 for(const l of d.links){if(!l||!ent.has(l.child)||!ent.has(l.parent)||!BC_REL.includes(l.relation)||!bcHttps(l.evidence_url))continue;
  if(!up.has(l.child))up.set(l.child,[]);up.get(l.child).push(l);if(!down.has(l.parent))down.set(l.parent,[]);down.get(l.parent).push(l)}
 for(const l of d.listings){if(!l||!ent.has(l.entity)||!src.has(l.source)||!BC_ORDER.includes(l.level)||typeof l.reason!=='string')continue;if(!lists.has(l.entity))lists.set(l.entity,[]);lists.get(l.entity).push(l)}
 for(const v of lists.values())v.sort((a,b)=>BC_ORDER.indexOf(a.level)-BC_ORDER.indexOf(b.level));
 for(const o of (Array.isArray(d.operators)?d.operators:[])){if(!o||!ent.has(o.entity)||!bcHttps(o.evidence_url))continue;if(!ops.has(o.entity))ops.set(o.entity,[]);ops.get(o.entity).push(o)}
 return {ent,alias,up,down,lists,ops,src}}
async function bcLoad(force=false){if(bc.data&&!force&&bc.fresh)return bc.data;if(bc.loading)return bc.loading;
 let cached=null;try{const c=JSON.parse(localStorage.getItem('ml.bc.v1')||'null');if(c&&bcValid(c.d)&&Number.isFinite(c.t))cached=c}catch{}
 if(cached&&!bc.data){bc.data=cached.d;bc.idx=bcIndex(cached.d)}
 if(cached&&!force&&Date.now()-cached.t<6*3600000){bc.fresh=true;return bc.data}
 bc.loading=(async()=>{try{const r=await fetch('?api=boycott',{headers:{accept:'application/json'},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('bc '+r.status);const d=await r.json();if(!bcValid(d))throw Error('bad');bc.data=d;bc.idx=bcIndex(d);bc.fresh=true;bc.error=false;try{localStorage.setItem('ml.bc.v1',JSON.stringify({t:Date.now(),d}))}catch{}}catch{bc.error=!bc.data}finally{bc.loading=null}return bc.data})();
 return bc.loading}
// Brand names (from the barcode database or typed by the user) match any alias as whole words. A product name matches only
// longer aliases (6+ letters), so short names like "Ring" or "HP" are never guessed from a product title.
function bcMatch(brand,name){const x=bc.idx;if(!x)return null;
 const tokens=String(brand??'').split(',').map(bcWords).filter(t=>t.trim().length>=2);
 for(const t of tokens)for(const a of x.alias)if(t===a.w||(a.len>=4&&t.includes(a.w)))return {key:a.key,by:a.text};
 const n=bcWords(name);if(n.trim().length>=6)for(const a of x.alias)if(a.len>=6&&n.includes(a.w))return {key:a.key,by:a.text};
 return null}
// Walk up the ownership chain (at most 4 steps) and collect the nearest listed owner, plus related listed brands.
function bcResolve(key){const x=bc.idx,e=x.ent.get(key);if(!e)return null;const own=x.lists.get(key)||[];
 let via=null;const seen=new Set([key]);let frontier=[{key,path:[]}];
 for(let depth=0;depth<4&&frontier.length&&!via;depth++){const next=[];
  for(const f of frontier)for(const l of (x.up.get(f.key)||[])){if(seen.has(l.parent))continue;seen.add(l.parent);const path=[...f.path,l];
   if(!via&&l.relation!=='made_by'&&x.lists.has(l.parent))via={key:l.parent,path,listings:x.lists.get(l.parent)};next.push({key:l.parent,path})}
  frontier=next}
 const chain=[];let cur=key;for(let i=0;i<4;i++){const ls=(x.up.get(cur)||[]);if(!ls.length)break;chain.push(...ls);const nx=ls.find(l=>l.relation!=='made_by')||ls[0];if(chain.length>8||!nx)break;cur=nx.parent}
 const related=[];const owners=[...new Set((x.up.get(key)||[]).filter(l=>l.relation!=='made_by').map(l=>l.parent))];
 for(const o of owners)for(const l of (x.down.get(o)||[]))if(l.child!==key&&x.lists.has(l.child)&&!(via&&via.key===l.child))related.push({kind:'sibling',owner:o,brand:l.child,level:x.lists.get(l.child)[0].level});
 for(const l of (x.down.get(key)||[]))if(x.lists.has(l.child))related.push({kind:'child',owner:key,brand:l.child,level:x.lists.get(l.child)[0].level});
 const opKeys=[key,...(via?via.path.map(l=>l.parent):[]),...chain.map(l=>l.parent)];const ops=[];const opSeen=new Set();
 for(const k of opKeys)for(const o of (x.ops.get(k)||[])){const id=o.entity+'|'+o.operator;if(!opSeen.has(id)){opSeen.add(id);ops.push(o)}}
 return {key,entity:e,own,via,chain:own.length?[]:(via?via.path:chain),related:related.slice(0,4),ops:ops.slice(0,3)}}
// v56: No Thanks-style verdict. Two tiles side by side: the boycott status (always named as BDS's) and the HAC halal status
// (from the HAC brand match). Grey, never green, when a brand is not on the BDS lists: absence is not clearance.
function bcLk(e){if(!e||!e.lk)return null;const p=safeElement('p','bc-lk bc-lk-'+e.lk,u('lk_'+e.lk)+(e.lk_note?' · '+e.lk_note:''));return p}
function bcTile(kind,cls,label,big,sub){const t=safeElement('div','bc-tile bc-tile-'+kind+' '+cls);t.append(safeElement('small','bc-tile-k',label),safeElement('strong','bc-tile-v',big));if(sub)t.append(safeElement('span','bc-tile-s',sub));return t}
function bcVerdict(o){const box=safeElement('section','bc-verdict');box.setAttribute('aria-label',u('vTitle'));const tiles=safeElement('div','bc-tiles');
 if(o.unknown){tiles.append(bcTile('bc','bc-t-none',u('vBoycott'),u('scUnknownV'),u('scUnknownS')),bcTile('hac','bc-h-none',u('vHalal'),u('scUnknownV'),u('scUnknownS')));box.append(tiles);return box}
 let bt;const is729=o.code&&/^729\d{10}$/.test(o.code);const r=o.res;const main=r?(r.own[0]||r.via?.listings?.[0]||null):null;
 if(!bc.idx)bt=bcTile('bc','bc-t-none',u('vBoycott'),u('vUnknown'),'');
 else if(main)bt=bcTile('bc','bc-t-'+main.level,u('vBoycott'),u('v_'+main.level),r.own.length?u('vOwnSub'):bcFmt('vViaSub',{owner:bcName(r.via.key)}));
 else if(is729)bt=bcTile('bc','bc-t-bds_consumer',u('vBoycott'),u('v729'),u('v729Sub'));
 else bt=bcTile('bc','bc-t-none',u('vBoycott'),u('vNone'),u('vNoneSub'));
 const h=o.hac;let ht;
 if(h&&h.status==='certified')ht=bcTile('hac','bc-h-ok',u('vHalal'),'✓ '+u('hCert'),h.name);
 else if(h&&h.status==='cancelled')ht=bcTile('hac','bc-h-bad',u('vHalal'),'✗ '+u('hCancel'),h.name);
 else if(h&&h.status==='delisted')ht=bcTile('hac','bc-h-bad',u('vHalal'),u('hDelisted'),h.name);
 else if(o.hacCompany)ht=bcTile('hac','bc-h-none',u('vHalal'),u('hCheckBrand'),hacFmt('hCompanySub',{n:o.hacCompany}));
 else ht=bcTile('hac','bc-h-none',u('vHalal'),u('hNone'),u('hNoneSub'));
 tiles.append(bt,ht);box.append(tiles);const lk=r&&bcLk(r.entity);if(lk)box.append(lk);return box}
// v57 (phase 2): which HAC categories hold local alternatives for a listed brand. This only points to HAC's own categories;
// it is not a claim about the brand. A brand without an entry inherits its owner's.
const BC_ALT={'coca-cola':['soft-drinks','beverages'],sprite:['soft-drinks','beverages'],fanta:['soft-drinks','beverages'],kinley:['soft-drinks','beverages'],'lion-soda':['soft-drinks','beverages'],
 pepsi:['soft-drinks','beverages'],'seven-up':['soft-drinks','beverages'],mirinda:['soft-drinks','beverages'],'mountain-dew':['soft-drinks','energy-drinks'],aquafina:['beverages'],gatorade:['energy-drinks','beverages'],
 sodastream:['soft-drinks','beverages'],lays:['snacks'],doritos:['snacks'],cheetos:['snacks'],quaker:['oats','cereals'],costa:['beverages'],
 'pizza-hut':['restaurants','pizza'],dominos:['restaurants','pizza'],'papa-johns':['restaurants','pizza'],'burger-king':['restaurants'],mcdonalds:['restaurants'],kfc:['restaurants','chicken'],'taco-bell':['restaurants']};
function bcAltCats(key){const x=bc.idx;let k=key;for(let i=0;i<5&&k;i++){if(BC_ALT[k])return BC_ALT[k];const up=(x.up.get(k)||[]).find(l=>l.relation!=='made_by');k=up?up.parent:null}return null}
function bcAltButton(r){if(!r)return null;const main=r.own[0]||r.via?.listings?.[0];if(!main)return null;const cats=bcAltCats(r.key);if(!cats)return null;
 const b=safeElement('button','dsc-linkbtn bc-alt',u('bcAlt'));b.type='button';b.onclick=()=>hacAlternatives({slug:'',name:r.entity.name,cats});return b}
// Report form. Nothing is published from a report: staff read them and check the sources first.
function bcDev(){return typeof liveDevice==='function'?liveDevice():(typeof facDevice==='function'?facDevice():'')}
function bcReportBox(o){const box=document.createElement('details');box.className='bc-report';const sum=document.createElement('summary');sum.textContent=u('bcReport');box.append(sum);
 const sel=document.createElement('select');sel.className='dsc-select';sel.setAttribute('aria-label',u('bcRKind'));
 for(const k of (o.entity?['wrong','outdated','other']:['missing','other'])){const op=document.createElement('option');op.value=k;op.textContent=u('bcR_'+k);sel.append(op)}
 const ta=document.createElement('textarea');ta.className='bc-rnote';ta.maxLength=300;ta.rows=2;ta.placeholder=u('bcRNote');ta.setAttribute('aria-label',u('bcRNote'));
 const send=safeElement('button','dsc-linkbtn bc-rsend',u('bcRSend'));send.type='button';const msg=safeElement('p','bc-note','');msg.setAttribute('role','status');
 send.onclick=async()=>{send.disabled=true;msg.textContent='';
  const body={kind:sel.value,entity:o.entity||null,barcode:o.code&&/^\d{8,14}$/.test(o.code)?o.code:null,brand:o.entity?null:(String(o.brand||o.name||'').trim().slice(0,100)||null),note:ta.value.trim().slice(0,300)||null,device:bcDev()};
  try{const r=await fetch('?api=bc-report',{method:'POST',headers:{'content-type':'application/json'},credentials:'omit',body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
   const j=await r.json().catch(()=>({}));msg.textContent=r.ok?(j.saved?u('bcRThanks'):u('bcRSame')):(r.status===429?u('bcRMany'):u('bcRFail'));if(r.ok){sel.disabled=true;ta.disabled=true}else send.disabled=false}
  catch{msg.textContent=u('bcRFail');send.disabled=false}};
 box.append(sel,ta,send,msg);return box}
// v57 (phase 3): remember the status of brands this device has looked at, and say so when a source changes it.
function bcSeenGet(){try{const v=JSON.parse(localStorage.getItem('ml.bc.seen.v1')||'{}');return v&&typeof v==='object'?v:{}}catch{return {}}}
function bcSeenSet(v){try{const keys=Object.keys(v);if(keys.length>200)for(const k of keys.slice(0,keys.length-200))delete v[k];localStorage.setItem('ml.bc.seen.v1',JSON.stringify(v))}catch{}}
function bcStatusOf(key){const r=bcResolve(key);const m=r&&(r.own[0]||r.via?.listings?.[0]);return m?m.level:'none'}
function bcRemember(key){if(!bc.idx||!bc.idx.ent.has(key))return;const v=bcSeenGet();v[key]=bcStatusOf(key);bcSeenSet(v)}
function bcChanges(){if(!bc.idx)return [];const v=bcSeenGet(),out=[];for(const [k,old] of Object.entries(v)){if(!bc.idx.ent.has(k))continue;const now=bcStatusOf(k);if(now!==old)out.push({key:k,old,now})}return out}
function bcChangesCard(){const ch=bcChanges();if(!ch.length)return null;const c=safeElement('div','dsc-card bc-changes');c.append(safeElement('h3','',u('bcChanged')));
 for(const x of ch.slice(0,10)){const row=safeElement('button','dsc-row');row.type='button';row.append(safeElement('span','dsc-row-text',x.now==='none'?bcFmt('bcChangedGone',{name:bcName(x.key)}):bcFmt('bcChangedNew',{name:bcName(x.key),level:u('bc_'+x.now)})));
  row.onclick=()=>{const r=bcResolve(x.key);if(r)row.replaceWith(bcCard(r))};c.append(row)}
 const ok=safeElement('button','dsc-linkbtn',u('bcChangedOk'));ok.type='button';ok.onclick=()=>{const v=bcSeenGet();for(const x of ch)v[x.key]=x.now;bcSeenSet(v);c.remove()};c.append(ok);return c}
function bcLink(text,href){const a=safeElement('a','bc-src',text+' ↗');a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a}
function bcName(k){return bc.idx?.ent.get(k)?.name||k}
function bcBadge(level){return safeElement('span','bc-badge bc-'+level,u('bc_'+level))}
function bcWhy(listing,chain){const x=bc.idx,s=x.src.get(listing.source),box=document.createElement('details');box.className='bc-why';
 const sum=document.createElement('summary');sum.textContent=u('bcWhy');box.append(sum);
 if(chain&&chain.length){const c=safeElement('div','bc-chain');c.append(safeElement('strong','',u('bcChain')));
  for(const l of chain){const row=safeElement('p','bc-chain-row');row.append(document.createTextNode(bcName(l.child)+' → '+u('rel_'+l.relation)+': '+bcName(l.parent)+(l.detail?'. '+l.detail:'')+' '));row.append(bcLink(u('bcEvidence')+(l.evidence_name?': '+l.evidence_name:''),l.evidence_url));c.append(row)}
  box.append(c)}
 box.append(safeElement('p','bc-reason',listing.reason));
 if(listing.quote){const q=safeElement('blockquote','bc-quote','“'+listing.quote+'”');q.setAttribute('lang','en');box.append(safeElement('small','bc-label',u('bcSourceSays')),q)}
 if(s){const meta=safeElement('p','bc-meta');meta.append(document.createTextNode(s.name+' · '+s.publisher+(s.published_on?' · '+bcFmt('bcPublished',{d:bcDate(s.published_on)}):'')+' · '+bcFmt('bcChecked',{d:bcDate(listing.checked_on||s.checked_on)})+' '));meta.append(bcLink(u('bcRead'),s.url));box.append(meta);if(s.note)box.append(safeElement('p','bc-note',s.note))}
 if(state.lang!=='en')box.append(safeElement('p','bc-note',u('bcEnglish')));
 return box}
function bcCard(res,matchedBy,noLk){const c=safeElement('article','bc-card');c.dataset.entity=res.key;
 const head=safeElement('div','bc-head');head.append(safeElement('span','bc-kicker',u('bcTitle')),safeElement('strong','bc-name',res.entity.name));c.append(head);const lkp=noLk?null:bcLk(res.entity);if(lkp)c.append(lkp);
 const main=res.own[0]||res.via?.listings?.[0]||null;
 if(main){c.classList.add('bc-lvl-'+main.level);const line=safeElement('div','bc-line');line.append(bcBadge(main.level));
  if(!res.own.length&&res.via)line.append(safeElement('span','bc-via',bcFmt('bcVia',{owner:bcName(res.via.key)})));c.append(line,safeElement('p','bc-desc',u('bc_'+main.level+'_d')));
  if(!res.own.length&&res.via)c.append(safeElement('p','bc-sub',bcFmt('bcItselfNot',{name:res.entity.name})));
  for(const l of (res.own.length?res.own:res.via.listings))c.append(bcWhy(l,res.own.length?[]:res.via.path))}
 else{c.classList.add('bc-lvl-none');c.append(safeElement('div','bc-line',u('bcNone')));const srcs=[...bc.idx.src.values()].map(s=>s.name).join('; ');c.append(safeElement('p','bc-desc',bcFmt('bcNoneD',{src:srcs})));
  if(res.chain.length){const w=document.createElement('details');w.className='bc-why';const s=document.createElement('summary');s.textContent=u('bcChain');w.append(s);for(const l of res.chain){const row=safeElement('p','bc-chain-row');row.append(document.createTextNode(bcName(l.child)+' → '+u('rel_'+l.relation)+': '+bcName(l.parent)+(l.detail?'. '+l.detail:'')+' '));row.append(bcLink(u('bcEvidence'),l.evidence_url));w.append(row)}c.append(w)}}
 for(const r of res.related){const t=r.kind==='child'?bcFmt('bcOwns',{owner:bcName(r.owner),brand:bcName(r.brand),level:u('bc_'+r.level)}):bcFmt('bcSameOwner',{owner:bcName(r.owner),brand:bcName(r.brand),level:u('bc_'+r.level)});
  const b=safeElement('button','bc-related',t);b.type='button';b.onclick=()=>{const rr=bcResolve(r.brand);if(rr)c.replaceWith(bcCard(rr))};c.append(b)}
 for(const o of res.ops){const p=safeElement('p','bc-op');p.append(safeElement('strong','',u('bcInLk')+': '),document.createTextNode(o.operator+(o.detail?'. '+o.detail:'')+' ('+bcFmt('bcAsOf',{d:bcDate(o.as_of)})+') '),bcLink(o.evidence_name||u('bcEvidence'),o.evidence_url));c.append(p)}
 if(matchedBy)c.append(safeElement('p','bc-match',bcFmt('bcMatched',{name:matchedBy})));
 c.append(bcReportBox({entity:res.key}));bcRemember(res.key);
 return c}
function bc729Card(){const c=safeElement('article','bc-card bc-lvl-bds_consumer');const head=safeElement('div','bc-head');head.append(safeElement('span','bc-kicker',u('bcTitle')),safeElement('strong','bc-name',u('bc729')));c.append(head,safeElement('p','bc-desc',u('bc729D')));
 const p=safeElement('p','bc-meta');p.append(bcLink(u('bcGs1'),'https://www.gs1.org/standards/id-keys/company-prefix'));c.append(p);
 const l=bc.idx?.lists.get('israeli-produce')?.[0];if(l){const line=safeElement('div','bc-line');line.append(bcBadge(l.level));c.append(line,bcWhy(l,[]))}
 return c}
// Nodes for a barcode scan or a typed brand: the 729 notice, then the boycott card (or "not on the lists we track").
function bcScanNodes(o){const m=bc.idx?bcMatch(o.brand,o.name):null;const r=m?bcResolve(m.key):null;const nodes=[bcVerdict({res:r,hac:o.hac||null,code:o.code,hacCompany:o.hacCompany||0})];
 if(!bc.idx){if(bc.error)nodes.push(safeElement('p','dsc-empty',u('bcUnavailable')));return nodes}
 if(o.code&&/^729\d{10}$/.test(o.code))nodes.push(bc729Card());
 if(r){nodes.push(bcCard(r,m.by,true));const ab=bcAltButton(r);if(ab)nodes.splice(1,0,ab)}
 else if(o.brand||o.name){const c=safeElement('article','bc-card bc-lvl-none');const head=safeElement('div','bc-head');head.append(safeElement('span','bc-kicker',u('bcTitle')),safeElement('strong','bc-name',String(o.brand||o.name).slice(0,80)));
  c.append(head,safeElement('div','bc-line',u('bcNone')),safeElement('p','bc-desc',bcFmt('bcNoneD',{src:[...bc.idx.src.values()].map(s=>s.name).join('; ')})),bcReportBox({code:o.code,brand:o.brand,name:o.name}));nodes.push(c)}
 return nodes}
function bcSearchNodes(q,hacHit){if(!bc.idx||!q||/^\d+$/.test(q))return [];const m=bcMatch(q,'');if(!m)return [];const r=bcResolve(m.key);if(!r)return [];const ab=bcAltButton(r);return [bcVerdict({res:r,hac:hacHit||null}),...(ab?[ab]:[]),bcCard(r,m.by,true)]}
function bcBrowse(){if(!bc.idx)return null;const x=bc.idx,box=document.createElement('details');box.className='dsc-card dsc-browse bc-browse';
 const listed=[...x.lists.entries()];
 const sum=document.createElement('summary');sum.append(safeElement('span','',u('bcList')+' ('+listed.length+')'),safeElement('span','dsc-chev','⌄'));sum.querySelector('.dsc-chev').setAttribute('aria-hidden','true');box.append(sum);
 const g=x.src.get('bds_guide');if(g)box.append(safeElement('p','bc-note',bcFmt('bcListNote',{src:g.name,d:bcDate(g.published_on),c:bcDate(g.checked_on)})));
 const lkOf=k=>{let e=x.ent.get(k);for(let i=0;i<4&&e;i++){if(e.lk)return e.lk;const up=(x.up.get(e.key)||[]).find(l=>l.relation!=='made_by');e=up?x.ent.get(up.parent):null}return null};
 const groups=[['bcLkFirst',k=>['sold','online'].includes(lkOf(k)),true],['bcLkOther',k=>!lkOf(k),false],['bcLkNot',k=>lkOf(k)==='not_sold',false]];
 let drawn=false;box.addEventListener('toggle',()=>{if(!box.open||drawn)return;drawn=true;
  for(const [gk,test,open] of groups){const inG=listed.filter(([k])=>test(k));if(!inG.length)continue;const sec=document.createElement('details');sec.className='bc-lkgroup';sec.dataset.group=gk;sec.open=open;
   const ss=document.createElement('summary');ss.textContent=u(gk)+' ('+inG.length+')';sec.append(ss);
   for(const lvl of BC_ORDER){const rows=inG.filter(([,ls])=>ls[0].level===lvl).sort((a,b)=>bcName(a[0]).localeCompare(bcName(b[0])));if(!rows.length)continue;
    sec.append(safeElement('h3','bc-group',u('bc_'+lvl)+' ('+rows.length+')'));const wrap=safeElement('div','dsc-rows');
    for(const [k] of rows){const row=safeElement('button','dsc-row');row.type='button';const t=safeElement('span','dsc-row-text');t.append(safeElement('strong','',bcName(k)));const lv=lkOf(k);if(lv)t.append(safeElement('small','',u('lk_'+lv)));row.append(t,bcBadge(lvl));row.onclick=()=>{const r=bcResolve(k);if(r)row.replaceWith(bcCard(r))};wrap.append(row)}
    sec.append(wrap)}
   box.append(sec)}});
 return box}
