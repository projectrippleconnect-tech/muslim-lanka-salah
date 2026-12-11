// ---- Muslim Lanka LIVE (phase 1, docs/LIVE-PLAN.md): announcements from official and trusted sources, reviewed before they
// appear. The feed is one cached JSON (?api=live); district, saved items and the last copy stay on this phone only.
// Shared links (?live=<id>) open the item even for people who have never used the app. Nothing here is personal. ----
var liveReady=false; // paint() can run before this file's constants exist; LIVE paints only once liveInit has run
var lv={data:null,loading:null,error:false,offline:false,cat:'all',more:false,q:'',shown:30,shared:null};
const LIVE_STORE='ml.live.v1',LIVE_FEED='ml.live.feed.v1',LIVE_SITE='https://muslim-lanka-live.vercel.app/';
const LIVE_CATS=['official','community','local','education','jobs','halal','alerts','hajj','events','services','laws','utilities','health','transport','welfare','tax','trade','consumer','civic','news'];
// v46 shortcuts: a chip is a group of categories (or a view: dates, local, saved).
const LIVE_GROUPS={alerts:['alerts','utilities'],laws:['laws','tax','trade','consumer','civic'],jobs:['jobs'],education:['education'],muslim:['official','community','hajj','halal','events'],
 news:['news'],utilities:['utilities'],health:['health'],transport:['transport'],welfare:['welfare','services'],business:['trade','tax','consumer']};
const LIVE_MAIN=['all','alerts','dates','news','laws','local','jobs','education','muslim'],LIVE_MORE=['utilities','health','transport','welfare','business','saved'];
// v48: sources grouped for the filter panel. A source not listed here goes under its kind (news) or Other.
const LIVE_SRC_GROUP={acju:'muslim',mrca:'muslim',hac:'muslim',customs:'gov',labour:'gov',ird:'gov',immigration:'gov',boi:'gov',pucsl:'gov',slbfe:'gov',
 'dmc-weather':'safety','dmc-landslide':'safety','dmc-flood':'safety',police:'safety',health:'safety',nbts:'safety',nwsdb:'safety',ntc:'safety',
 uoc:'edu',jfn:'edu',sjp:'edu',rjt:'edu',wyb:'edu',pdn:'edu',uwu:'edu',sliate:'edu',cmc:'local','np-council':'local'};
const LIVE_SRC_ORDER=['muslim','gov','safety','edu','local','news','other'];
function liveSrcGroup(it){return it.si&&LIVE_SRC_GROUP[it.si]||(it.c==='news'||/^n-/.test(it.si||'')?'news':'other')}
const LIVE_PROVINCES={western:[['colombo','gampaha','kalutara'],'Western','மேல்','බස්නාහිර'],central:[['kandy','matale','nuwaraeliya'],'Central','மத்திய','මධ්‍යම'],southern:[['galle','matara','hambantota'],'Southern','தென்','දකුණු'],northern:[['jaffna','kilinochchi','mannar','mullaitivu','vavuniya'],'Northern','வடக்கு','උතුරු'],eastern:[['ampara','batticaloa','trincomalee'],'Eastern','கிழக்கு','නැගෙනහිර'],northwestern:[['kurunegala','puttalam'],'North Western','வடமேல்','වයඹ'],northcentral:[['anuradhapura','polonnaruwa'],'North Central','வடமத்திய','උතුරු මැද'],uva:[['badulla','monaragala'],'Uva','ஊவா','ඌව'],sabaragamuwa:[['ratnapura','kegalle'],'Sabaragamuwa','சப்ரகமுவ','සබරගමුව']};
const LIVE_DISTRICTS={ampara:['Ampara','அம்பாறை','අම්පාර'],anuradhapura:['Anuradhapura','அனுராதபுரம்','අනුරාධපුර'],badulla:['Badulla','பதுளை','බදුල්ල'],batticaloa:['Batticaloa','மட்டக்களப்பு','මඩකලපුව'],colombo:['Colombo','கொழும்பு','කොළඹ'],galle:['Galle','காலி','ගාල්ල'],gampaha:['Gampaha','கம்பஹா','ගම්පහ'],hambantota:['Hambantota','அம்பாந்தோட்டை','හම්බන්තොට'],jaffna:['Jaffna','யாழ்ப்பாணம்','යාපනය'],kalutara:['Kalutara','களுத்துறை','කළුතර'],kandy:['Kandy','கண்டி','මහනුවර'],kegalle:['Kegalle','கேகாலை','කෑගල්ල'],kilinochchi:['Kilinochchi','கிளிநொச்சி','කිලිනොච්චිය'],kurunegala:['Kurunegala','குருநாகல்','කුරුණෑගල'],mannar:['Mannar','மன்னார்','මන්නාරම'],matale:['Matale','மாத்தளை','මාතලේ'],matara:['Matara','மாத்தறை','මාතර'],monaragala:['Monaragala','மொனராகலை','මොණරාගල'],mullaitivu:['Mullaitivu','முல்லைத்தீவு','මුලතිව්'],nuwaraeliya:['Nuwara Eliya','நுவரெலியா','නුවරඑළිය'],polonnaruwa:['Polonnaruwa','பொலன்னறுவை','පොළොන්නරුව'],puttalam:['Puttalam','புத்தளம்','පුත්තලම'],ratnapura:['Ratnapura','இரத்தினபுரி','රත්නපුර'],trincomalee:['Trincomalee','திருகோணமலை','ත්‍රිකුණාමලය'],vavuniya:['Vavuniya','வவுனியா','වව්නියාව']};
Object.assign(UI.en,{liveNav:'LIVE',liveEyebrow:'MUSLIM LANKA',liveSub:'Official information. Relevant to you.',liveSearch:'Search LIVE',liveAllLk:'All Sri Lanka',liveDistrict:'Your district',liveEmpty:'Nothing here yet. LIVE shows only announcements from official and trusted sources.',liveNoMatch:'No announcements match.',liveLoading:'Loading…',liveOffline:'Showing the copy saved on this phone. Check your connection.',liveUnavailable:'LIVE is not available right now.',liveViewAll:'View all',liveImportant:'Important',liveFrom:'From {src}',liveOpenSource:'Open the original',liveShare:'Share',liveSave:'Save',liveSavedBtn:'Saved',liveReport:'Report a mistake',liveReportWhy:'What is wrong?',live_wrong:'Wrong information',live_outdated:'Out of date',live_offensive:'Offensive',live_other:'Something else',liveReportThanks:'Thank you. We will check it.',liveReportLimit:'Thank you. You have sent several reports today; please try again tomorrow.',liveReportFail:'Could not send. Please try again.',livePublished:'Published',liveUpdated:'Updated',liveEvent:'Date',liveDeadline:'Closing date',liveEnded:'This announcement has ended.',liveNote:'Muslim Lanka summarises announcements and links to the original. Please check the source before you act.',liveCopied:'Link copied',liveGone:'This announcement is no longer available.',liveMore:'More',liveShowMore:'Show more',liveNoSaved:'No saved announcements. Tap Save on one to keep it here, on this phone only.',liveGetApp:'Prayer times, Qibla, halal directory and LIVE in Tamil, Sinhala and English. Free, no ads, no sign-up.',liveOpenApp:'Open Muslim Lanka',
 live_all:'All',live_official:'Official',live_community:'Community',live_local:'Local',live_education:'Education',live_jobs:'Jobs',live_halal:'Halal',live_alerts:'Alerts',live_hajj:'Hajj & Umrah',live_events:'Events',live_services:'Services',live_saved:'Saved',live_laws:'Laws & rules',live_utilities:'Power & water',live_health:'Health',live_transport:'Roads & transport',live_welfare:'Welfare',live_tax:'Tax',live_trade:'Import & export',live_consumer:'Consumer',live_civic:'Civic',live_dates:'Dates',live_muslim:'Muslim affairs',live_business:'Business',liveAreas:'My areas',liveAreasHint:'Show announcements for all of Sri Lanka plus the areas you follow. Saved on this phone only.',liveAreasDone:'Done',liveAreasClear:'All Sri Lanka',liveProvince:'{p} Province',liveNational:'All Sri Lanka',liveOfficial:'Official source',liveUrgent:'Urgent alerts',liveUpcoming:'Upcoming deadlines',liveLatest:'Latest official announcements',liveCloses:'Closes {when}',liveClosesToday:'Closes today',liveFromNotice:'Date taken from the notice. Check the original before you act.',liveCalendar:'Add to calendar',liveNoDates:'No upcoming dates from official sources right now.',liveWhere:'Area',live_news:'News',liveNewsSection:'Latest news',liveNewsNote:'A news report from {src}, not an official announcement. Read the full story on their site.',liveReadStory:'Read the full story',liveFilter:'Filter',liveSortBy:'Sort by',liveSortRelevant:'Most relevant',liveSortNewest:'Newest first',liveSortClosing:'Closing soon',liveOnly:'Show only',liveOnlyDates:'With a closing or event date',liveSources:'Sources',liveClearAll:'Clear all',liveShowResults:'Show {n}',liveNSources:'{n} sources',liveToday:'Today',liveYesterday:'Yesterday',liveThisWeek:'This week',liveEarlier:'Earlier',liveSG_muslim:'Muslim institutions',liveSG_gov:'Government',liveSG_safety:'Safety, health and utilities',liveSG_edu:'Universities and education',liveSG_local:'Local councils',liveSG_news:'News outlets',liveSG_other:'Other'});
Object.assign(UI.ta,{liveNav:'LIVE',liveEyebrow:'முஸ்லிம் லங்கா',liveSub:'அதிகாரப்பூர்வ தகவல். உங்களுக்குப் பொருத்தமானது.',liveSearch:'LIVE இல் தேடுக',liveAllLk:'முழு இலங்கை',liveDistrict:'உங்கள் மாவட்டம்',liveEmpty:'இங்கு இன்னும் எதுவும் இல்லை. LIVE அதிகாரப்பூர்வ மற்றும் நம்பகமான மூலங்களின் அறிவிப்புகளை மட்டுமே காட்டும்.',liveNoMatch:'பொருந்தும் அறிவிப்புகள் இல்லை.',liveLoading:'ஏற்றப்படுகிறது…',liveOffline:'இந்தத் தொலைபேசியில் சேமித்த நகல் காட்டப்படுகிறது. இணைப்பைச் சரிபார்க்கவும்.',liveUnavailable:'LIVE இப்போது கிடைக்கவில்லை.',liveViewAll:'அனைத்தையும் காண்க',liveImportant:'முக்கியம்',liveFrom:'{src} இலிருந்து',liveOpenSource:'மூலத்தைத் திற',liveShare:'பகிர்',liveSave:'சேமி',liveSavedBtn:'சேமிக்கப்பட்டது',liveReport:'தவறைத் தெரிவி',liveReportWhy:'என்ன தவறு?',live_wrong:'தவறான தகவல்',live_outdated:'காலாவதியானது',live_offensive:'புண்படுத்துவது',live_other:'வேறு ஏதாவது',liveReportThanks:'நன்றி. நாங்கள் சரிபார்ப்போம்.',liveReportLimit:'நன்றி. இன்று பல முறை தெரிவித்துள்ளீர்கள்; நாளை மீண்டும் முயற்சிக்கவும்.',liveReportFail:'அனுப்ப முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',livePublished:'வெளியிடப்பட்டது',liveUpdated:'புதுப்பிக்கப்பட்டது',liveEvent:'தேதி',liveDeadline:'இறுதித் தேதி',liveEnded:'இந்த அறிவிப்பு முடிந்துவிட்டது.',liveNote:'முஸ்லிம் லங்கா அறிவிப்புகளைச் சுருக்கி மூலத்துடன் இணைக்கிறது. செயல்படும் முன் மூலத்தைச் சரிபார்க்கவும்.',liveCopied:'இணைப்பு நகலெடுக்கப்பட்டது',liveGone:'இந்த அறிவிப்பு இனி கிடைக்காது.',liveMore:'மேலும்',liveShowMore:'மேலும் காட்டு',liveNoSaved:'சேமித்த அறிவிப்புகள் இல்லை. ஒரு அறிவிப்பில் சேமி என்பதைத் தட்டினால் அது இந்தத் தொலைபேசியில் மட்டும் இருக்கும்.',liveGetApp:'தொழுகை நேரங்கள், கிப்லா, ஹலால் பட்டியல், LIVE — தமிழ், சிங்களம், ஆங்கிலத்தில். இலவசம், விளம்பரம் இல்லை, பதிவு தேவையில்லை.',liveOpenApp:'முஸ்லிம் லங்காவைத் திற',
 live_all:'அனைத்தும்',live_official:'அதிகாரப்பூர்வ',live_community:'சமூகம்',live_local:'உள்ளூர்',live_education:'கல்வி',live_jobs:'வேலைவாய்ப்பு',live_halal:'ஹலால்',live_alerts:'எச்சரிக்கைகள்',live_hajj:'ஹஜ் & உம்ரா',live_events:'நிகழ்வுகள்',live_services:'சேவைகள்',live_saved:'சேமித்தவை',live_laws:'சட்டங்கள்',live_utilities:'மின்சாரம் & நீர்',live_health:'சுகாதாரம்',live_transport:'வீதி & போக்குவரத்து',live_welfare:'நலன்புரி',live_tax:'வரி',live_trade:'இறக்குமதி & ஏற்றுமதி',live_consumer:'நுகர்வோர்',live_civic:'குடிமை',live_dates:'தேதிகள்',live_muslim:'முஸ்லிம் விவகாரம்',live_business:'வணிகம்',liveAreas:'எனது பகுதிகள்',liveAreasHint:'முழு இலங்கைக்குமான அறிவிப்புகளுடன் நீங்கள் தேர்ந்தெடுத்த பகுதிகளின் அறிவிப்புகளும் காட்டப்படும். இந்தத் தொலைபேசியில் மட்டும் சேமிக்கப்படும்.',liveAreasDone:'முடிந்தது',liveAreasClear:'முழு இலங்கை',liveProvince:'{p} மாகாணம்',liveNational:'முழு இலங்கை',liveOfficial:'அதிகாரப்பூர்வ மூலம்',liveUrgent:'அவசர எச்சரிக்கைகள்',liveUpcoming:'வரவிருக்கும் இறுதித் தேதிகள்',liveLatest:'சமீபத்திய அதிகாரப்பூர்வ அறிவிப்புகள்',liveCloses:'{when} முடிவடைகிறது',liveClosesToday:'இன்று முடிவடைகிறது',liveFromNotice:'தேதி அறிவிப்பிலிருந்து எடுக்கப்பட்டது. செயல்படும் முன் மூலத்தைச் சரிபார்க்கவும்.',liveCalendar:'நாட்காட்டியில் சேர்',liveNoDates:'அதிகாரப்பூர்வ மூலங்களிலிருந்து தற்போது வரவிருக்கும் தேதிகள் இல்லை.',liveWhere:'பகுதி',live_news:'செய்திகள்',liveNewsSection:'சமீபத்திய செய்திகள்',liveNewsNote:'{src} வெளியிட்ட செய்தி; அதிகாரப்பூர்வ அறிவிப்பு அல்ல. முழுச் செய்தியை அவர்களின் தளத்தில் படிக்கவும்.',liveReadStory:'முழுச் செய்தியைப் படிக்க',liveFilter:'வடிகட்டு',liveSortBy:'வரிசைப்படுத்து',liveSortRelevant:'மிகப் பொருத்தமானவை',liveSortNewest:'புதியவை முதலில்',liveSortClosing:'விரைவில் முடிவடைபவை',liveOnly:'இவற்றை மட்டும் காட்டு',liveOnlyDates:'இறுதி அல்லது நிகழ்வுத் தேதியுடன்',liveSources:'மூலங்கள்',liveClearAll:'அனைத்தையும் நீக்கு',liveShowResults:'{n} காட்டு',liveNSources:'{n} மூலங்கள்',liveToday:'இன்று',liveYesterday:'நேற்று',liveThisWeek:'இந்த வாரம்',liveEarlier:'முன்னர்',liveSG_muslim:'முஸ்லிம் நிறுவனங்கள்',liveSG_gov:'அரசாங்கம்',liveSG_safety:'பாதுகாப்பு, சுகாதாரம், பொதுச் சேவைகள்',liveSG_edu:'பல்கலைக்கழகங்கள், கல்வி',liveSG_local:'உள்ளூராட்சி மன்றங்கள்',liveSG_news:'செய்தி ஊடகங்கள்',liveSG_other:'ஏனையவை'});
Object.assign(UI.si,{liveNav:'LIVE',liveEyebrow:'මුස්ලිම් ලංකා',liveSub:'නිල තොරතුරු. ඔබට අදාළ.',liveSearch:'LIVE හි සොයන්න',liveAllLk:'මුළු ශ්‍රී ලංකාව',liveDistrict:'ඔබේ දිස්ත්‍රික්කය',liveEmpty:'මෙහි තවම කිසිවක් නැත. LIVE පෙන්වන්නේ නිල සහ විශ්වාසදායී මූලාශ්‍රවල නිවේදන පමණි.',liveNoMatch:'ගැළපෙන නිවේදන නැත.',liveLoading:'පූරණය වෙමින්…',liveOffline:'මෙම දුරකථනයේ සුරැකි පිටපත පෙන්වයි. සම්බන්ධතාවය පරීක්ෂා කරන්න.',liveUnavailable:'LIVE දැන් ලබා ගත නොහැක.',liveViewAll:'සියල්ල බලන්න',liveImportant:'වැදගත්',liveFrom:'{src} වෙතින්',liveOpenSource:'මුල් පිටපත විවෘත කරන්න',liveShare:'බෙදාගන්න',liveSave:'සුරකින්න',liveSavedBtn:'සුරැකිණි',liveReport:'වැරැද්දක් වාර්තා කරන්න',liveReportWhy:'වැරැද්ද කුමක්ද?',live_wrong:'වැරදි තොරතුරු',live_outdated:'යල් පැන ගිය',live_offensive:'අපහාසාත්මක',live_other:'වෙනත් දෙයක්',liveReportThanks:'ස්තූතියි. අපි එය පරීක්ෂා කරන්නෙමු.',liveReportLimit:'ස්තූතියි. ඔබ අද වාර්තා කිහිපයක් යැවූ බැවින් හෙට නැවත උත්සාහ කරන්න.',liveReportFail:'යැවිය නොහැකි විය. නැවත උත්සාහ කරන්න.',livePublished:'ප්‍රකාශිතයි',liveUpdated:'යාවත්කාලීන කළේ',liveEvent:'දිනය',liveDeadline:'අවසන් දිනය',liveEnded:'මෙම නිවේදනය අවසන් වී ඇත.',liveNote:'මුස්ලිම් ලංකා නිවේදන සාරාංශ කර මුල් පිටපතට සබැඳි ලබා දෙයි. ක්‍රියා කිරීමට පෙර මූලාශ්‍රය පරීක්ෂා කරන්න.',liveCopied:'සබැඳිය පිටපත් කළා',liveGone:'මෙම නිවේදනය තවදුරටත් ලබා ගත නොහැක.',liveMore:'තවත්',liveShowMore:'තවත් පෙන්වන්න',liveNoSaved:'සුරැකි නිවේදන නැත. නිවේදනයක සුරකින්න තට්ටු කළ විට එය මෙම දුරකථනයේ පමණක් තබා ගනී.',liveGetApp:'සලාත් වේලාවන්, කිබ්ලා, හලාල් නාමාවලිය සහ LIVE — දෙමළ, සිංහල සහ ඉංග්‍රීසියෙන්. නොමිලේ, දැන්වීම් නැත, ලියාපදිංචිය අවශ්‍ය නැත.',liveOpenApp:'මුස්ලිම් ලංකා විවෘත කරන්න',
 live_all:'සියල්ල',live_official:'නිල',live_community:'ප්‍රජාව',live_local:'ප්‍රාදේශීය',live_education:'අධ්‍යාපනය',live_jobs:'රැකියා',live_halal:'හලාල්',live_alerts:'අනතුරු ඇඟවීම්',live_hajj:'හජ් සහ උම්රා',live_events:'වැඩසටහන්',live_services:'සේවා',live_saved:'සුරැකි',live_laws:'නීති හා රෙගුලාසි',live_utilities:'විදුලිය හා ජලය',live_health:'සෞඛ්‍ය',live_transport:'මාර්ග හා ප්‍රවාහන',live_welfare:'සුබසාධන',live_tax:'බදු',live_trade:'ආනයන හා අපනයන',live_consumer:'පාරිභෝගික',live_civic:'පුරවැසි',live_dates:'දින',live_muslim:'මුස්ලිම් කටයුතු',live_business:'ව්‍යාපාර',liveAreas:'මගේ ප්‍රදේශ',liveAreasHint:'මුළු ශ්‍රී ලංකාවටම අදාළ නිවේදන සමඟ ඔබ තෝරාගත් ප්‍රදේශවල නිවේදනද පෙන්වයි. මෙම දුරකථනයේ පමණක් සුරැකේ.',liveAreasDone:'හරි',liveAreasClear:'මුළු ශ්‍රී ලංකාව',liveProvince:'{p} පළාත',liveNational:'මුළු ශ්‍රී ලංකාව',liveOfficial:'නිල මූලාශ්‍රය',liveUrgent:'හදිසි අනතුරු ඇඟවීම්',liveUpcoming:'ළඟ එන අවසන් දින',liveLatest:'නවතම නිල නිවේදන',liveCloses:'{when} අවසන් වේ',liveClosesToday:'අද අවසන් වේ',liveFromNotice:'දිනය නිවේදනයෙන් ගත් එකකි. ක්‍රියා කිරීමට පෙර මුල් පිටපත පරීක්ෂා කරන්න.',liveCalendar:'දින දර්ශනයට එක් කරන්න',liveNoDates:'නිල මූලාශ්‍රවලින් දැනට ළඟ එන දින නැත.',liveWhere:'ප්‍රදේශය',live_news:'පුවත්',liveNewsSection:'නවතම පුවත්',liveNewsNote:'{src} පළ කළ පුවතකි; නිල නිවේදනයක් නොවේ. සම්පූර්ණ පුවත ඔවුන්ගේ වෙබ් අඩවියේ කියවන්න.',liveReadStory:'සම්පූර්ණ පුවත කියවන්න',liveFilter:'පෙරහන',liveSortBy:'පෙළගස්වන්න',liveSortRelevant:'වඩාත් අදාළ',liveSortNewest:'නවතම පළමුව',liveSortClosing:'ඉක්මනින් අවසන් වන',liveOnly:'මේවා පමණක් පෙන්වන්න',liveOnlyDates:'අවසන් හෝ සිදුවීම් දිනයක් සහිත',liveSources:'මූලාශ්‍ර',liveClearAll:'සියල්ල ඉවත් කරන්න',liveShowResults:'{n} පෙන්වන්න',liveNSources:'මූලාශ්‍ර {n}',liveToday:'අද',liveYesterday:'ඊයේ',liveThisWeek:'මෙම සතිය',liveEarlier:'කලින්',liveSG_muslim:'මුස්ලිම් ආයතන',liveSG_gov:'රජය',liveSG_safety:'ආරක්ෂාව, සෞඛ්‍ය හා උපයෝගිතා',liveSG_edu:'විශ්වවිද්‍යාල හා අධ්‍යාපනය',liveSG_local:'පළාත් පාලන ආයතන',liveSG_news:'පුවත් මාධ්‍ය',liveSG_other:'වෙනත්'});

function liveOn(){return mlRemote.live?.enabled===true}
// v46: several followed areas (districts). v44-v45 kept one "district"; it becomes the first area.
function livePrefs(){let p=null;try{p=JSON.parse(localStorage.getItem(LIVE_STORE)||'null')}catch{}p=p&&typeof p==='object'?p:{};
 let areas=Array.isArray(p.areas)?p.areas:(p.district?[p.district]:[]);areas=[...new Set(areas.filter(d=>LIVE_DISTRICTS[d]))].slice(0,25);
 return {areas,district:areas[0]||'',saved:Array.isArray(p.saved)?p.saved.map(liveSane).filter(Boolean).slice(0,50):[],
  sort:['relevant','newest','closing'].includes(p.sort)?p.sort:'relevant',
  srcs:Array.isArray(p.srcs)?p.srcs.filter(x=>typeof x==='string'&&/^[a-z0-9-]{2,40}$/.test(x)).slice(0,60):[],datesOnly:p.datesOnly===true}}
function liveSavePrefs(p){try{localStorage.setItem(LIVE_STORE,JSON.stringify({areas:p.areas||[],saved:p.saved||[],sort:p.sort||'relevant',srcs:p.srcs||[],datesOnly:!!p.datesOnly}))}catch{}}
// Every item is checked again on the phone: only known fields, plain strings, https links.
function liveSane(x){
 if(!x||typeof x!=='object'||!Number.isSafeInteger(x.id)||x.id<1||!LIVE_CATS.includes(x.c)||!x.t||typeof x.t!=='object')return null;
 const t={},s={};for(const l of ['en','ta','si']){const a=cleanText(x.t[l],200);if(a)t[l]=a;const b=cleanText(x.s?.[l],600);if(b)s[l]=b}
 if(!Object.keys(t).length)return null;
 const o={id:x.id,c:x.c,t,s,src:cleanText(x.src,120)||'Muslim Lanka',d:Array.isArray(x.d)?x.d.filter(v=>LIVE_DISTRICTS[v]).slice(0,25):[],p:x.p===1,r:x.r===1||x.r===2?x.r:0,l:['en','ta','si'].includes(x.l)?x.l:'',of:x.of===1,ad:x.ad===1,si:typeof x.si==='string'&&/^[a-z0-9-]{2,40}$/.test(x.si)?x.si:''};
 if(x.c==='news'){const tz=cleanText(x.x,220);if(tz)o.x=tz}
 if(typeof x.u==='string'&&/^https:\/\/[^\s<>"]+$/.test(x.u)&&x.u.length<=600)o.u=x.u;
 for(const k of ['at','up','ev','dl','ex'])if(typeof x[k]==='string'&&Number.isFinite(Date.parse(x[k])))o[k]=x[k];
 return o}
function liveLang(it){return it.t[state.lang]?state.lang:(it.l&&it.t[it.l]?it.l:(it.t.en?'en':Object.keys(it.t)[0]))}
function liveTitle(it){return it.t[liveLang(it)]}
function liveSummary(it){const l=liveLang(it);return it.s[l]||(it.c==='news'&&it.x)||''}
function liveDistrictName(k){const n=LIVE_DISTRICTS[k];return n?n[{en:0,ta:1,si:2}[state.lang]||0]:k}
// The place of an item: "All Sri Lanka", a province when it covers one exactly, else district names.
function liveWhereLabel(it,short){if(!it.d.length)return u('liveNational');const li={en:1,ta:2,si:3}[state.lang]||1;
 for(const [k,v] of Object.entries(LIVE_PROVINCES))if(v[0].length===it.d.length&&v[0].every(d=>it.d.includes(d)))return u('liveProvince').replace('{p}',v[li]);
 return short?it.d.slice(0,2).map(liveDistrictName).join(', ')+(it.d.length>2?' +'+(it.d.length-2):''):it.d.map(liveDistrictName).join(', ')}
function liveForMe(it,areas){return !it.d.length||!areas.length||it.d.some(d=>areas.includes(d))}
function liveLocal(it,areas){return areas.length>0&&it.d.length>0&&it.d.some(d=>areas.includes(d))}
function liveUpcoming(it,now){const t=it.dl?Date.parse(it.dl):it.ev?Date.parse(it.ev):NaN;return Number.isFinite(t)&&t>now?t:0}
// Ranking (not only by date): pinned and priority, urgency (alerts), your areas, a closing date soon, then recency.
function liveScore(it,areas,now){const at=it.at?Date.parse(it.at):now,ageH=Math.max(0,(now-at)/3600000);let sc=0;
 if(it.p)sc+=1000;sc+=it.r*150;
 if(it.c==='alerts')sc+=ageH<24?260:60;else if(it.c==='utilities'||it.c==='transport')sc+=ageH<72?120:20;
 if(liveLocal(it,areas))sc+=180;
 const up=liveUpcoming(it,now);if(up){const days=(up-now)/86400000;sc+=days<=3?140:days<=14?90:days<=45?40:10}
 return sc+Math.max(0,120-ageH*120/(24*14))}
// Ranked, then varied: each further item from a source that is already shown sinks a little, so one busy source (a
// university posting ten vacancies) cannot fill the top of the list. Urgent alerts and pinned items are not held back.
function liveRank(list,areas){const now=Date.now(),seen=new Map();
 const scored=list.map(x=>[liveScore(x,areas,now),x]).sort((a,b)=>b[0]-a[0]);
 return scored.map(([sc,x])=>{const k=x.si||x.src,n=seen.get(k)||0;seen.set(k,n+1);return [x.p||x.c==='alerts'?sc:sc-n*60,x]}).sort((a,b)=>b[0]-a[0]).map(x=>x[1])}
function liveCountdown(iso){const t=Date.parse(iso),now=Date.now(),days=Math.floor((t-now)/86400000);
 if(new Date(t).toDateString()===new Date(now).toDateString())return u('liveClosesToday');
 return u('liveCloses').replace('{when}',liveWhen(iso))}
function liveWhen(iso){if(!iso)return '';const t=Date.parse(iso),now=Date.now(),loc={en:'en-LK',ta:'ta-LK',si:'si-LK'}[state.lang]||'en-LK';
 try{const diff=(t-now)/1000,abs=Math.abs(diff),rtf=new Intl.RelativeTimeFormat(loc,{numeric:'auto'});
  if(abs<3600)return rtf.format(Math.round(diff/60),'minute');if(abs<86400)return rtf.format(Math.round(diff/3600),'hour');if(abs<7*86400)return rtf.format(Math.round(diff/86400),'day');
  return new Intl.DateTimeFormat(loc,{day:'numeric',month:'short',year:new Date(t).getFullYear()===new Date().getFullYear()?undefined:'numeric'}).format(new Date(t))}catch{return new Date(t).toISOString().slice(0,10)}}
function liveDate(iso){try{return new Intl.DateTimeFormat({en:'en-LK',ta:'ta-LK',si:'si-LK'}[state.lang]||'en-LK',{weekday:'short',day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(iso))}catch{return iso.slice(0,16).replace('T',' ')}}
function liveEnded(it){return Boolean(it.ex&&Date.parse(it.ex)<Date.now())}

async function liveFetch(path){const r=await fetch('?api=live'+path,{credentials:'omit',signal:AbortSignal.timeout(9000)});if(r.status===404)return null;if(!r.ok)throw Error('live '+r.status);return r.json()}
function liveLoad(force){if(lv.loading&&!force)return lv.loading;
 if(!lv.data){try{const c=JSON.parse(localStorage.getItem(LIVE_FEED)||'null');if(c&&Array.isArray(c.items)){lv.data=c.items.map(liveSane).filter(Boolean);lv.offline=true}}catch{}}
 lv.loading=(async()=>{try{const j=await liveFetch('');if(!j||j.format!==1||!Array.isArray(j.items))throw Error('bad feed');
   lv.data=j.items.map(liveSane).filter(Boolean);lv.error=false;lv.offline=false;try{localStorage.setItem(LIVE_FEED,JSON.stringify({at:Date.now(),items:j.items.slice(0,120)}))}catch{}}
  catch{lv.error=true;if(lv.data)lv.offline=true}
  finally{lv.loading=null;livePaint()}})();return lv.loading}

// v45: a source that publishes in the reader's language (ACJU posts EN, TA and SI separately) shows only those posts;
// a source with nothing in that language (DMC, SLBFE: English only) still shows everything it has.
function liveForLang(list){const has=new Set();for(const x of list)if(x.t[state.lang])has.add(x.src);
 return list.filter(x=>x.t[state.lang]||!has.has(x.src))}
// News: only stories in the reader's language; English stories when there are none in that language.
function liveNewsForLang(list){const news=list.filter(x=>x.c==='news');const mine=news.filter(x=>x.l===state.lang||(!x.l&&x.t[state.lang]));
 return (mine.length?mine:news.filter(x=>x.l==='en'||x.t.en)).sort((a,b)=>Date.parse(b.at||0)-Date.parse(a.at||0))}
function liveFilterActive(p){return p.sort!=='relevant'||p.srcs.length>0||p.datesOnly}
function liveFiltered(){const p=livePrefs(),now=Date.now();const live=(lv.data||[]).filter(x=>!liveEnded(x));
 // News stays apart from announcements, unless the reader picked news sources in the filter.
 const wantsNews=p.srcs.some(id=>/^n-/.test(id));
 let list=lv.cat==='saved'?p.saved:lv.cat==='news'?liveNewsForLang(live):liveForLang(live.filter(x=>x.c!=='news')).concat(wantsNews&&lv.cat==='all'?liveNewsForLang(live):[]);
 if(lv.cat!=='saved'&&p.srcs.length)list=list.filter(x=>p.srcs.includes(x.si));
 if(lv.cat!=='saved'&&p.datesOnly)list=list.filter(x=>liveUpcoming(x,now));
 if(LIVE_GROUPS[lv.cat])list=list.filter(x=>LIVE_GROUPS[lv.cat].includes(x.c));
 if(lv.cat!=='saved')list=list.filter(x=>liveForMe(x,p.areas));
 if(lv.cat==='local')list=list.filter(x=>liveLocal(x,p.areas)||(!p.areas.length&&x.d.length));
 const q=lv.q.trim().toLowerCase();if(q){const words=q.split(/\s+/).filter(Boolean);
  // Search across all three languages: titles, summaries, source and place names (every spelling we know).
  list=list.filter(x=>{const hay=[...Object.values(x.t),...Object.values(x.s),x.src,u('live_'+x.c),...x.d.flatMap(d=>LIVE_DISTRICTS[d]||[])].join(' ').toLowerCase();return words.every(w=>hay.includes(w))})}
 if(lv.cat==='dates')return list.filter(x=>liveUpcoming(x,now)).sort((a,b)=>liveUpcoming(a,now)-liveUpcoming(b,now));
 if(lv.cat==='saved')return list;
 const t=x=>Date.parse(x.at||0)||0;
 if(p.sort==='newest'||lv.cat==='news')return list.slice().sort((a,b)=>t(b)-t(a));
 if(p.sort==='closing'){const up=list.filter(x=>liveUpcoming(x,now)).sort((a,b)=>liveUpcoming(a,now)-liveUpcoming(b,now));return up.concat(list.filter(x=>!liveUpcoming(x,now)).sort((a,b)=>t(b)-t(a)))}
 return liveRank(list,p.areas)}
// How many items a shortcut would show, for the count on its chip.
function liveChipCount(c){if(c==='saved'||!lv.data)return 0;const keep=lv.cat;lv.cat=c;const n=liveFiltered().length;lv.cat=keep;return n}
function liveDayLabel(iso){const d=new Date(Date.parse(iso||0)),now=new Date(),day=86400000,start=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime(),t=d.getTime();
 if(!Number.isFinite(t)||!iso)return u('liveEarlier');if(t>=start)return u('liveToday');if(t>=start-day)return u('liveYesterday');if(t>=start-6*day)return u('liveThisWeek');return u('liveEarlier')}

function liveCard(it,compact,newsList){const card=safeElement('button','live-card'+(it.p?' pinned':'')+(compact?' compact':'')+(it.c==='news'?' news':''));card.type='button';
 const meta=safeElement('span','live-meta');const cat=safeElement('span','live-cat live-cat-'+it.c,u('live_'+it.c));meta.append(cat);
 if(it.p)meta.append(safeElement('span','live-imp',u('liveImportant')));
 const when=liveWhen(it.at);if(when)meta.append(safeElement('span','live-when',when));
 if(it.c!=='news')meta.append(safeElement('span','live-where',liveWhereLabel(it,true)));
 const lang=liveLang(it);const title=safeElement('strong','live-title',liveTitle(it));if(lang!==state.lang)title.lang=lang;
 card.append(meta,title);
 const sum=liveSummary(it);if(sum&&(!compact||newsList)){const s=safeElement('span','live-sum',sum);if(lang!==state.lang)s.lang=lang;card.append(s)}
 const foot=safeElement('span','live-foot');const src=safeElement('span','live-src',(it.of?'✓ ':'')+it.src);if(it.of)src.title=u('liveOfficial');foot.append(src);
 if(it.dl&&Date.parse(it.dl)>Date.now())foot.append(safeElement('span','live-dl',liveCountdown(it.dl)));
 card.append(foot);card.onclick=()=>liveOpenItem(it);return card}

function liveRenderTab(){const root=$('liveBody');if(!root||!liveReady)return;const p=livePrefs();root.replaceChildren();
 const bar=safeElement('div','live-bar');const input=safeElement('input');input.type='search';input.placeholder=u('liveSearch');input.setAttribute('aria-label',u('liveSearch'));input.value=lv.q;input.maxLength=80;input.enterKeyHint='search';
 input.oninput=()=>{lv.q=input.value;lv.shown=30;liveRenderList()};
 const sel=safeElement('button','live-areas','📍 '+liveAreasLabel(p.areas));sel.type='button';sel.setAttribute('aria-label',u('liveAreas'));sel.onclick=liveAreasSheet;
 const nf=(p.sort!=='relevant'?1:0)+(p.srcs.length?1:0)+(p.datesOnly?1:0);
 const fb=safeElement('button','live-filter-btn'+(nf?' on':''),'⚙'+(nf?' '+nf:''));fb.type='button';fb.setAttribute('aria-label',u('liveFilter'));fb.title=u('liveFilter');fb.onclick=liveFilterSheet;
 bar.append(input,sel,fb);
 const chips=safeElement('div','live-chips');chips.setAttribute('role','tablist');
 const chip=(c)=>{const n=c==='all'||c==='saved'?0:liveChipCount(c);const b=safeElement('button','live-chip'+(lv.cat===c?' on':''),u('live_'+c));if(n){const k=safeElement('span','live-count',String(n>99?'99+':n));b.append(k)}b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(lv.cat===c));b.onclick=()=>{lv.cat=c;lv.shown=30;liveRenderTab()};return b};
 for(const c of LIVE_MAIN)chips.append(chip(c));
 const showMore=lv.more||LIVE_MORE.includes(lv.cat);
 if(!showMore){const m=safeElement('button','live-chip more',u('liveMore')+' ›');m.type='button';m.onclick=()=>{lv.more=true;liveRenderTab()};chips.append(m)}
 else for(const c of LIVE_MORE)chips.append(chip(c));
 const pills=safeElement('div','live-pills');
 const pill=(label,clear)=>{const b=safeElement('button','live-pill',label+' ✕');b.type='button';b.onclick=()=>{const q=livePrefs();clear(q);liveSavePrefs(q);lv.shown=30;liveRenderTab()};pills.append(b)};
 if(p.sort!=='relevant')pill(u(p.sort==='newest'?'liveSortNewest':'liveSortClosing'),q=>{q.sort='relevant'});
 if(p.srcs.length)pill(p.srcs.length===1?(liveSourceName(p.srcs[0])||u('liveNSources').replace('{n}','1')):u('liveNSources').replace('{n}',p.srcs.length),q=>{q.srcs=[]});
 if(p.datesOnly)pill(u('liveOnlyDates'),q=>{q.datesOnly=false});
 const status=safeElement('p','live-status');status.id='liveStatus';status.setAttribute('role','status');
 const list=safeElement('div','live-list');list.id='liveList';
 root.append(bar,chips);if(pills.childElementCount)root.append(pills);root.append(status,list);liveRenderList()}
function liveSourceName(id){const it=(lv.data||[]).find(x=>x.si===id);return it?it.src:''}
// The filter panel: sort order, only items with a date, and sources grouped by kind (with how many items each has now).
function liveFilterSheet(){const p=livePrefs(),body=safeElement('div','live-filter-sheet');let sort=p.sort,dates=p.datesOnly;const pick=new Set(p.srcs);
 const h=t=>body.append(safeElement('h4','live-filter-h',t));
 h(u('liveSortBy'));const seg=safeElement('div','live-seg');seg.setAttribute('role','radiogroup');
 const sorts=[['relevant','liveSortRelevant'],['newest','liveSortNewest'],['closing','liveSortClosing']];
 for(const [k,l] of sorts){const b=safeElement('button','live-seg-btn'+(sort===k?' on':''),u(l));b.type='button';b.setAttribute('role','radio');b.setAttribute('aria-checked',String(sort===k));b.dataset.sort=k;
  b.onclick=()=>{sort=k;for(const x of seg.children){x.classList.toggle('on',x.dataset.sort===k);x.setAttribute('aria-checked',String(x.dataset.sort===k))}};seg.append(b)}
 body.append(seg);
 h(u('liveOnly'));const dl=safeElement('label','live-dist');const db=document.createElement('input');db.type='checkbox';db.checked=dates;db.className='live-only-dates';db.onchange=()=>{dates=db.checked};dl.append(db,document.createTextNode(' '+u('liveOnlyDates')));body.append(dl);
 h(u('liveSources'));
 const counts=new Map(),names=new Map(),groups=new Map();
 for(const it of (lv.data||[]).filter(x=>!liveEnded(x)&&liveForMe(x,p.areas))){if(!it.si)continue;counts.set(it.si,(counts.get(it.si)||0)+1);names.set(it.si,it.src);groups.set(it.si,liveSrcGroup(it))}
 for(const g of LIVE_SRC_ORDER){const ids=[...counts.keys()].filter(id=>groups.get(id)===g).sort((a,b)=>names.get(a).localeCompare(names.get(b)));if(!ids.length)continue;
  const fs=safeElement('fieldset','live-prov');const lg=safeElement('legend','live-prov-name',u('liveSG_'+g));fs.append(lg);
  for(const id of ids){const l=safeElement('label','live-src-opt');const b=document.createElement('input');b.type='checkbox';b.value=id;b.checked=pick.has(id);b.onchange=()=>{if(b.checked)pick.add(id);else pick.delete(id)};
   l.append(b,document.createTextNode(' '+names.get(id)),safeElement('span','live-count',String(counts.get(id))));fs.append(l)}
  body.append(fs)}
 const acts=safeElement('div','live-actions');const clear=safeElement('button','secondary-button',u('liveClearAll'));clear.type='button';
 clear.onclick=()=>{sort='relevant';dates=false;pick.clear();db.checked=false;for(const x of body.querySelectorAll('.live-src-opt input'))x.checked=false;for(const x of seg.children){x.classList.toggle('on',x.dataset.sort==='relevant');x.setAttribute('aria-checked',String(x.dataset.sort==='relevant'))}};
 const done=safeElement('button','primary-button',u('liveAreasDone'));done.type='button';
 done.onclick=()=>{const q=livePrefs();q.sort=sort;q.datesOnly=dates;q.srcs=[...pick];liveSavePrefs(q);closeSheet();lv.shown=30;liveRenderTab()};
 acts.append(clear,done);body.append(acts);openSheet(u('liveFilter'),body)}
function liveAreasLabel(areas){if(!areas.length)return u('liveAllLk');const li={en:1,ta:2,si:3}[state.lang]||1;
 for(const v of Object.values(LIVE_PROVINCES))if(v[0].length===areas.length&&v[0].every(d=>areas.includes(d)))return u('liveProvince').replace('{p}',v[li]);
 return liveDistrictName(areas[0])+(areas.length>1?' +'+(areas.length-1):'')}
// Follow several areas without an account: districts grouped by province; a province box ticks all its districts.
function liveAreasSheet(){const p=livePrefs(),pick=new Set(p.areas),body=safeElement('div','live-areas-sheet'),li={en:1,ta:2,si:3}[state.lang]||1;
 body.append(safeElement('p','live-areas-hint',u('liveAreasHint')));
 const boxes=[];
 for(const [k,v] of Object.entries(LIVE_PROVINCES)){const g=safeElement('fieldset','live-prov');const lg=safeElement('legend');const pl=safeElement('label','live-prov-name');const pb=document.createElement('input');pb.type='checkbox';
  pl.append(pb,document.createTextNode(' '+u('liveProvince').replace('{p}',v[li])));lg.append(pl);g.append(lg);
  const ds=[];for(const d of v[0]){const l=safeElement('label','live-dist');const b=document.createElement('input');b.type='checkbox';b.value=d;b.checked=pick.has(d);
   b.onchange=()=>{if(b.checked)pick.add(d);else pick.delete(d);pb.checked=ds.every(x=>x.checked)};l.append(b,document.createTextNode(' '+liveDistrictName(d)));g.append(l);ds.push(b);boxes.push(b)}
  pb.checked=ds.every(x=>x.checked);pb.onchange=()=>{for(const b of ds){b.checked=pb.checked;if(pb.checked)pick.add(b.value);else pick.delete(b.value)}};body.append(g)}
 const acts=safeElement('div','live-actions');const clear=safeElement('button','secondary-button',u('liveAreasClear'));clear.type='button';
 clear.onclick=()=>{pick.clear();for(const b of body.querySelectorAll('input'))b.checked=false};
 const done=safeElement('button','primary-button',u('liveAreasDone'));done.type='button';
 done.onclick=()=>{const q=livePrefs();q.areas=Object.keys(LIVE_DISTRICTS).filter(d=>pick.has(d));liveSavePrefs(q);closeSheet();lv.shown=30;liveRenderTab();livePaintPreview()};
 acts.append(clear,done);body.append(acts);openSheet(u('liveAreas'),body)}
function liveSection(list,title,items){if(!items.length)return;list.append(safeElement('h3','live-section',title));for(const it of items)list.append(liveCard(it,true))}
function liveRenderList(){const list=$('liveList'),status=$('liveStatus');if(!list)return;list.replaceChildren();status.textContent='';
 if(!lv.data&&lv.cat!=='saved'){status.textContent=lv.error?u('liveUnavailable'):u('liveLoading');return}
 if(lv.offline&&lv.cat!=='saved')status.textContent=u('liveOffline');
 let items=liveFiltered();const p=livePrefs();
 if(!items.length){list.append(safeElement('p','live-empty',lv.cat==='saved'?u('liveNoSaved'):lv.cat==='dates'&&!lv.q?u('liveNoDates'):(lv.q||p.areas.length||lv.cat!=='all')?u('liveNoMatch'):u('liveEmpty')));return}
 // The All view starts with what needs attention: urgent alerts for your areas, then the nearest closing dates.
 if(lv.cat==='all'&&!lv.q&&lv.shown<=30&&!liveFilterActive(p)){const now=Date.now();
  const urgent=items.filter(x=>x.c==='alerts'&&x.at&&now-Date.parse(x.at)<86400000).slice(0,3);
  const soon=items.filter(x=>!urgent.includes(x)&&liveUpcoming(x,now)).sort((a,b)=>liveUpcoming(a,now)-liveUpcoming(b,now)).slice(0,3);
  const news=liveNewsForLang((lv.data||[]).filter(x=>!liveEnded(x))).slice(0,3);
  liveSection(list,u('liveUrgent'),urgent);liveSection(list,u('liveUpcoming'),soon);
  if(news.length){liveSection(list,u('liveNewsSection'),news);const more=safeElement('button','live-news-more',u('liveViewAll')+' ›');more.type='button';more.onclick=()=>{lv.cat='news';lv.shown=30;liveRenderTab()};list.append(more)}
  if(urgent.length||soon.length||news.length){items=items.filter(x=>!urgent.includes(x)&&!soon.includes(x));list.append(safeElement('h3','live-section',u('liveLatest')))}}
 const byDay=(p.sort==='newest'||lv.cat==='news')&&lv.cat!=='saved';let lastDay='';
 for(const it of items.slice(0,lv.shown)){if(byDay){const d=liveDayLabel(it.at);if(d!==lastDay){list.append(safeElement('h3','live-section',d));lastDay=d}}list.append(liveCard(it,false,lv.cat==='news'||it.c==='news'))}
 if(items.length>lv.shown){const m=safeElement('button','secondary-button live-more',u('liveShowMore'));m.type='button';m.onclick=()=>{lv.shown+=30;liveRenderList()};list.append(m)}
 list.append(safeElement('p','live-note',u('liveNote')))}

function livePaintPreview(){const box=$('livePreview'),list=$('livePreviewList');if(!box||!list)return;
 const p=livePrefs(),items=liveRank(liveForLang(lv.data||[]).filter(x=>x.c!=='news'&&!liveEnded(x)&&liveForMe(x,p.areas)),p.areas).slice(0,3);
 box.hidden=!liveOn()||!items.length;list.replaceChildren();for(const it of items)list.append(liveCard(it,true))}
function livePaint(){if(!liveReady)return;const on=liveOn(),nav=$('liveNav');if(nav)nav.hidden=!on;
 if(on&&!lv.data&&!lv.loading&&/^https?:$/.test(location.protocol))liveLoad();
 livePaintPreview();
 const tab=$('liveTab');if(tab?.classList.contains('active')){if(on||lv.shared)liveRenderTab();else selectTab('today')}}

function liveShareUrl(it){return LIVE_SITE+'?live='+it.id+'&lang='+liveLang(it)}
function liveShareText(it){const l=liveLang(it),sum=it.s[l]||'',when=it.dl?'\n'+u('liveDeadline')+': '+liveDate(it.dl):it.ev?'\n'+u('liveEvent')+': '+liveDate(it.ev):'';
 return '*'+it.t[l]+'*'+(sum?'\n'+(sum.length>280?sum.slice(0,279)+'…':sum):'')+when+'\n'+u('liveFrom').replace('{src}',it.src)+'\nMuslim Lanka LIVE'}
async function liveShare(it){const url=liveShareUrl(it),text=liveShareText(it);
 if(navigator.share){try{await navigator.share({title:liveTitle(it),text,url});return}catch(e){if(e&&e.name==='AbortError')return}}
 const wa='https://wa.me/?text='+encodeURIComponent(text+'\n'+url);
 try{await navigator.clipboard?.writeText(text+'\n'+url);toast(u('liveCopied'))}catch{}
 window.open(wa,'_blank','noopener')}
function liveToggleSave(it,btn){const p=livePrefs(),i=p.saved.findIndex(x=>x.id===it.id);if(i>=0)p.saved.splice(i,1);else p.saved.unshift(it);p.saved=p.saved.slice(0,50);liveSavePrefs(p);
 const on=i<0;btn.textContent=on?'★ '+u('liveSavedBtn'):'☆ '+u('liveSave');btn.setAttribute('aria-pressed',String(on))}
function liveDevice(){if(typeof facDevice==='function')return facDevice();let t=null;try{t=localStorage.getItem('ml.device.v1')}catch{}
 if(!t||!/^[A-Za-z0-9_-]{22,64}$/.test(t)){const a=new Uint8Array(24);crypto.getRandomValues(a);t=btoa(String.fromCharCode(...a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');try{localStorage.setItem('ml.device.v1',t)}catch{}}return t}
async function liveReport(it,reason){try{const r=await fetch('?api=live-report',{method:'POST',headers:{'content-type':'application/json'},credentials:'omit',body:JSON.stringify({id:it.id,reason,device:liveDevice()}),signal:AbortSignal.timeout(8000)});
  toast(r.ok?u('liveReportThanks'):r.status===429?u('liveReportLimit'):u('liveReportFail'))}catch{toast(u('liveReportFail'))}}
function liveReportSheet(it){const body=safeElement('div','live-report');body.append(safeElement('p','',u('liveReportWhy')));
 for(const r of ['wrong','outdated','offensive','other']){const b=safeElement('button','secondary-button',u('live_'+r));b.type='button';b.onclick=()=>{closeSheet();liveReport(it,r)};body.append(b)}
 openSheet(u('liveReport'),body)}

function liveOpenItem(it,shared){const lang=liveLang(it),body=safeElement('article','live-item');if(lang!==state.lang)body.lang=lang;
 const meta=safeElement('p','live-meta');meta.append(safeElement('span','live-cat live-cat-'+it.c,u('live_'+it.c)));if(it.p)meta.append(safeElement('span','live-imp',u('liveImportant')));
 if(it.c!=='news')meta.append(safeElement('span','live-where',liveWhereLabel(it,false)));
 body.append(meta,safeElement('h3','live-item-title',it.t[lang]));
 if(liveEnded(it))body.append(safeElement('p','live-ended',u('liveEnded')));
 if(it.s[lang])body.append(safeElement('p','live-item-sum',it.s[lang]));else if(it.c==='news'&&it.x)body.append(safeElement('p','live-item-sum',it.x));
 if(it.c==='news')body.append(safeElement('p','live-newsnote',u('liveNewsNote').replace('{src}',it.src)));
 const facts=safeElement('dl','live-facts');const fact=(k,v)=>{facts.append(safeElement('dt','',u(k)),safeElement('dd','',v))};
 if(it.ev)fact('liveEvent',liveDate(it.ev));if(it.dl)fact('liveDeadline',liveDate(it.dl)+(Date.parse(it.dl)>Date.now()?' · '+liveCountdown(it.dl):''));if(it.at)fact('livePublished',liveDate(it.at));if(it.up)fact('liveUpdated',liveDate(it.up));
 if(facts.childElementCount)body.append(facts);
 if(it.ad&&(it.dl||it.ev))body.append(safeElement('p','live-fromnotice',u('liveFromNotice')));
 const src=safeElement('p','live-item-src',u('liveFrom').replace('{src}',it.src)+(it.of?' · ✓ '+u('liveOfficial'):''));body.append(src);
 if(it.u){const a=safeElement('a','live-open',u(it.c==='news'?'liveReadStory':'liveOpenSource')+' ↗');a.href=it.u;a.target='_blank';a.rel='noopener noreferrer';body.append(a)}
 const acts=safeElement('div','live-actions');
 const share=safeElement('button','primary-button live-share',u('liveShare'));share.type='button';share.onclick=()=>liveShare(it);
 const saved=livePrefs().saved.some(x=>x.id===it.id),save=safeElement('button','secondary-button',saved?'★ '+u('liveSavedBtn'):'☆ '+u('liveSave'));save.type='button';save.setAttribute('aria-pressed',String(saved));save.onclick=()=>liveToggleSave(it,save);
 const rep=safeElement('button','link-button live-report-btn',u('liveReport'));rep.type='button';rep.onclick=()=>liveReportSheet(it);
 acts.append(share,save);
 const up=liveUpcoming(it,Date.now());if(up){const cal=safeElement('button','secondary-button live-cal','📅 '+u('liveCalendar'));cal.type='button';cal.onclick=()=>liveCalendar(it);acts.append(cal)}
 if(typeof pushRemindButton==='function'){const rb=pushRemindButton(it);if(rb)acts.append(rb)}
 body.append(acts,rep,safeElement('p','live-note',u('liveNote')));
 if(shared){const get=safeElement('div','live-getapp');get.append(safeElement('p','',u('liveGetApp')));const b=safeElement('button','secondary-button',u('liveOpenApp'));b.type='button';b.onclick=closeSheet;get.append(b);body.append(get)}
 openSheet('LIVE',body)}

// A calendar file (.ics) for a closing date or event, with a reminder the day before. Made on the phone; nothing is sent.
function liveIcs(it,now){const t=it.dl||it.ev,d=new Date(Date.parse(t)+19800000),ymd=d.toISOString().slice(0,10).replace(/-/g,''),nx=new Date(d.getTime()+86400000).toISOString().slice(0,10).replace(/-/g,'');
 const esc=x=>String(x).replace(/[\\;,]/g,m=>'\\'+m).replace(/\r?\n/g,'\\n'),title=(it.dl?u('liveDeadline')+': ':'')+liveTitle(it);
 const stamp=new Date(now||Date.now()).toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z');
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Muslim Lanka//LIVE//EN','BEGIN:VEVENT','UID:live-'+it.id+'@muslim-lanka','DTSTAMP:'+stamp,
  'DTSTART;VALUE=DATE:'+ymd,'DTEND;VALUE=DATE:'+nx,'SUMMARY:'+esc(title.slice(0,180)),'DESCRIPTION:'+esc(u('liveFrom').replace('{src}',it.src)+(it.u?'\n'+it.u:'')),
  ...(it.u?['URL:'+it.u]:[]),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+esc(title.slice(0,120)),'TRIGGER:-P1D','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n')}
function liveCalendar(it){try{const blob=new Blob([liveIcs(it)],{type:'text/calendar'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='muslim-lanka-'+it.id+'.ics';document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}catch{toast(u('liveReportFail'))}}

// A shared link (?live=<id>&lang=..) opens its item, whatever the LIVE switch says (the item itself is public).
async function liveOpenShared(){let q;try{q=new URLSearchParams(location.search)}catch{return}const raw=q.get('live')||'';if(!/^[1-9][0-9]{0,12}$/.test(raw))return;
 const lang=q.get('lang');if(['en','ta','si'].includes(lang)&&!saved.lang&&state.lang!==lang){state.lang=lang;try{paint()}catch{}}
 lv.shared=Number(raw);try{const j=await liveFetch('&id='+raw);const it=j&&liveSane(j.item);if(it)liveOpenItem(it,true);else toast(u('liveGone'))}catch{toast(u('liveUnavailable'))}
 try{history.replaceState(null,'',location.pathname)}catch{}}

function liveInit(){liveReady=true;const v=$('liveViewAll');if(v)v.onclick=()=>selectTab('live');
 setInterval(()=>{if(!document.hidden&&liveOn())liveLoad(true)},600000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&liveOn()&&lv.data)liveLoad(true)});
 livePaint();liveOpenShared()}
liveInit();
