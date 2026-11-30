/* UI (v8): Easy / Pro modes, Telugu or English, one-tap LOOK strip, Quality sheet, help guide, grouped settings where
   every option explains what it does. Loaded last: it only arranges and explains what the other modules provide. */
(()=>{
const CC=window.CC,$=CC.$,S=CC.S,cam=CC.cam,T=o=>CC.tools.push(o),LK=window.LOOKS;
const h=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const te=()=>S.lang!=='en',tr=(a,b)=>te()?a:b;

/* ══════════ words ══════════  label: [Telugu name, Telugu explanation, English explanation] */
const W={
 'Focus peaking':['ఫోకస్ పీకింగ్','ఫోకస్‌లో ఉన్న అంచులు రంగులో మెరుస్తాయి. ఏది షార్ప్‌గా ఉందో చూడటానికి.','Edges that are in focus glow in colour.'],
 'Peaking sensitivity':['పీకింగ్ సెన్సిటివిటీ','ఎక్కువ పెడితే ఎక్కువ అంచులు రంగులో కనిపిస్తాయి.','Higher shows more edges.'],
 'Zebra stripes':['జీబ్రా గీతలు','మరీ ప్రకాశంగా (తెల్లగా కాలిపోయే) ఉన్న చోట గీతలు. గీతలు ఎక్కువైతే వెలుతురు తగ్గించండి.','Stripes where the picture is too bright.'],
 'Zebra level':['జీబ్రా స్థాయి','ఏ ప్రకాశం దాటితే గీతలు రావాలో.','Brightness where the stripes start.'],
 'False color':['ఫాల్స్ కలర్','ప్రకాశాన్ని రంగుల్లో చూపిస్తుంది: నీలం = చీకటి, బూడిద/ఆకుపచ్చ = సరైనది, పసుపు/ఎరుపు = మరీ ప్రకాశం.','Brightness as colours: blue dark, grey/green right, yellow/red too bright.'],
 'Histogram':['హిస్టోగ్రామ్','ప్రకాశ గ్రాఫ్. గ్రాఫ్ కుడి అంచుకి గట్టిగా తగిలితే తెల్లని భాగాలు కాలిపోతున్నాయి.','Brightness graph; hitting the right edge means clipped whites.'],
 'Waveform':['వేవ్‌ఫార్మ్','ఫ్రేమ్ ఎడమ నుండి కుడికి ప్రకాశం చూపించే ప్రో స్కోప్.','Pro scope: brightness across the frame.'],
 'Focus loupe (6×)':['ఫోకస్ లూప్ (6×)','ఫోకస్ పాయింట్‌ని 6 రెట్లు పెద్దగా చూపిస్తుంది.','Magnifies the focus point 6×.'],
 'Level horizon':['లెవెల్ (సమతలం)','ఫోన్ నిటారుగా ఉంటే గీత ఆకుపచ్చగా మారుతుంది. వంకర వీడియో రాదు.','The line turns green when the phone is level.'],
 'Grid':['గ్రిడ్','ఫ్రేమింగ్ కోసం గీతలు (రూల్ ఆఫ్ థర్డ్స్). రికార్డ్ కావు.','Framing lines; not recorded.'],
 'Frame guide':['ఫ్రేమ్ గైడ్','Reels (9:16), సినిమా (2.39) లాంటి కటింగ్ కోసం బయటి భాగాన్ని చీకటి చేస్తుంది. రికార్డ్ కాదు.','Darkens outside a target crop; not recorded.'],
 'Safe zones (90% / 80%)':['సేఫ్ జోన్స్','టీవీ/సోషల్ మీడియాలో కట్ అవ్వని భాగం.','Areas that are safe from cropping.'],
 'Anamorphic de-squeeze':['అనామార్ఫిక్ డీ-స్క్వీజ్','అనామార్ఫిక్ లెన్స్ అటాచ్‌మెంట్ వాడితే ప్రివ్యూ సరిగ్గా కనిపించడానికి.','For anamorphic lens attachments (preview).'],
 'Mirror front camera':['ముందు కెమెరా అద్దంలా','సెల్ఫీ ప్రివ్యూ అద్దంలా. రికార్డింగ్ మారదు.','Selfie preview mirrored; recording unchanged.'],
 'Spot meter at focus point':['స్పాట్ మీటర్','ఫోకస్ పాయింట్ దగ్గర ప్రకాశం % చూపిస్తుంది.','Brightness % at the focus point.'],
 'Monitor look (preview only)':['మానిటర్ లుక్ (స్క్రీన్‌పై మాత్రమే)','స్క్రీన్‌పై మాత్రమే మారుతుంది, ఫైల్‌లో రాదు.','Screen only, not in the file.'],
 'Vectorscope (orange line = skin tone)':['వెక్టర్‌స్కోప్','రంగుల గ్రాఫ్. నారింజ గీత = సహజమైన చర్మం రంగు దిశ.','Colour scope; the orange line is natural skin tone.'],
 'Clipping meter (HI / LO %)':['క్లిప్పింగ్ మీటర్','ఫ్రేమ్‌లో ఎంత భాగం పూర్తిగా తెలుపు (HI) లేదా నలుపు (LO) అయ్యిందో %.','How much of the frame is pure white or black.'],
 'Peaking color':['పీకింగ్ రంగు','',''],
 'RGB parade':['RGB పరేడ్','ఎరుపు/ఆకుపచ్చ/నీలం విడిగా చూపించే స్కోప్: వైట్ బ్యాలెన్స్ చెక్ కోసం.','Separate R/G/B scopes to check white balance.'],
 'Focus score meter (peak hold, tap to reset)':['ఫోకస్ స్కోర్','నంబర్ ఎంత పెద్దదైతే అంత షార్ప్. మాన్యువల్ ఫోకస్‌లో గరిష్ఠం వచ్చే వరకు తిప్పండి.','Higher number = sharper.'],
 'Skin zebra (second band, orange)':['స్కిన్ జీబ్రా','ముఖం సరైన ప్రకాశంలో ఉంటే నారింజ గీతలు వస్తాయి.','Orange stripes on correctly exposed skin.'],
 'Skin zebra from':['స్కిన్ జీబ్రా నుండి','',''],'Skin zebra to':['స్కిన్ జీబ్రా వరకు','',''],
 'False color scale':['ఫాల్స్ కలర్ స్కేల్','"Stops" = సినిమాటోగ్రాఫర్లు వాడే EL జోన్ పద్ధతి (0 = సరైన మిడ్-గ్రే).','Stops = EL zones used by cinematographers.'],
 'Resolution':['రిజల్యూషన్ (క్వాలిటీ)','"బెస్ట్" = మీ ఫోన్ బ్రౌజర్‌కి ఇచ్చే అత్యధిక క్వాలిటీ (4K వరకు).','"Best" = the highest your phone gives the browser (up to 4K).'],
 'Frame rate':['ఫ్రేమ్ రేట్ (fps)','24 = సినిమా ఫీల్, 30 = సాధారణం, 60 = స్మూత్ / స్లో మోషన్.','24 cinema feel, 30 normal, 60 smooth / slow motion.'],
 'Video format':['వీడియో ఫార్మాట్','ఆటోలోనే వదిలేయండి (అందుబాటులో ఉంటే MP4).','Leave on Auto (MP4 where available).'],
 'Bitrate':['బిట్‌రేట్','ఎక్కువ = మంచి క్వాలిటీ, పెద్ద ఫైల్. ఆటో రిజల్యూషన్‌ని బట్టి సరైనది ఎంచుకుంటుంది.','Higher = better quality, bigger files.'],
 'Countdown timer':['కౌంట్‌డౌన్ టైమర్','బటన్ నొక్కిన తర్వాత కొన్ని సెకన్లు ఆగి మొదలవుతుంది.','Waits a few seconds before starting.'],
 'Intervalometer (photo mode)':['టైమ్-లాప్స్ ఫోటోలు','ప్రతి కొన్ని సెకన్లకు ఒక ఫోటో ఆటోమేటిక్‌గా.','A photo automatically every few seconds.'],
 'Torch / light':['టార్చ్ లైట్','ఫోన్ ఫ్లాష్ లైట్ వెలుగుతూనే ఉంటుంది.','Keeps the phone light on.'],
 'Lock exposure + focus + WB':['వెలుతురు/ఫోకస్/రంగు లాక్','షాట్ మధ్యలో ప్రకాశం, ఫోకస్, రంగు మారకుండా ఆపుతుంది. స్క్రీన్‌ని నొక్కి పట్టుకున్నా ఇదే జరుగుతుంది.','Stops brightness, focus and colour changing mid-shot (also: long-press the screen).'],
 'Unlock all (back to Auto)':['అన్నీ ఆటోకి','',''],
 'Burst photos':['బర్స్ట్ ఫోటోలు','ఒక్క నొక్కుకి వరుసగా చాలా ఫోటోలు.','Several photos per press.'],
 'Exposure bracket (−1 / 0 / +1 EV)':['ఎక్స్‌పోజర్ బ్రాకెట్','చీకటి / సాధారణ / ప్రకాశ మూడు ఫోటోలు (HDR ఎడిటింగ్‌కి).','Three photos: darker, normal, brighter.'],
 'Auto-stop recording':['ఆటో-స్టాప్','ఇంత సమయం తర్వాత రికార్డింగ్ దానంతట అదే ఆగుతుంది.','Stops recording after this time.'],
 'Screen flash for front camera photos':['సెల్ఫీ స్క్రీన్ ఫ్లాష్','ముందు కెమెరా ఫోటోకి స్క్రీన్ తెల్లగా వెలుగుతుంది.','The screen lights up for selfies.'],
 'Save markers as a CSV next to each clip':['మార్కర్ల ఫైల్ (CSV)','రికార్డింగ్‌లో ◆ నొక్కిన సమయాలు ఎడిటింగ్ కోసం ఫైల్‌గా.','Times you pressed ◆, saved for editing.'],
 'Pre-record buffer (keeps recording before you press)':['ప్రీ-రికార్డ్','బటన్ నొక్కడానికి కొన్ని సెకన్ల ముందు నుండే వీడియో వస్తుంది (అకస్మాత్తుగా జరిగే షాట్స్ కోసం). బ్యాటరీ ఎక్కువ ఖర్చు.','Takes start a few seconds before you press.'],
 '180° shutter (1 / 2×fps)':['180° షట్టర్','సినిమా లాంటి సహజ మోషన్ బ్లర్ (24fps కి 1/48). ఫోన్ అనుమతిస్తేనే.','Natural cinema motion blur.'],
 'Anti-flicker 50 Hz (1/100)':['ఫ్లికర్ ఆపు 50Hz (భారత్)','ట్యూబ్‌లైట్/LED మిణుకు రాకుండా. భారత్‌లో కరెంట్ 50Hz.','Stops light flicker (India uses 50 Hz).'],
 'Anti-flicker 60 Hz (1/120)':['ఫ్లికర్ ఆపు 60Hz','అమెరికా లాంటి 60Hz దేశాల్లో.','For 60 Hz countries.'],
 'Base ISO (lowest noise)':['బేస్ ISO','తక్కువ నాయిస్ కోసం అత్యల్ప ISO.','Lowest ISO for the least noise.'],
 'White balance preset':['వైట్ బ్యాలెన్స్','రంగు సహజంగా ఉండేలా లైట్ రకం ఎంచుకోండి.','Pick your light type for natural colour.'],
 'Show shutter as angle (180° = 1 / 2×fps)':['షట్టర్ డిగ్రీల్లో చూపు','',''],
 'Grey card WB (aim focus point at grey/white)':['గ్రే కార్డ్ వైట్ బ్యాలెన్స్','తెల్ల/బూడిద కాగితంపై ఫోకస్ పెట్టి నొక్కండి: రంగు ఖచ్చితంగా సెట్ అవుతుంది.','Aim at white/grey paper for exact colour.'],
 'Microphone (record audio)':['మైక్ (సౌండ్ రికార్డ్)','ఆఫ్‌లో ఉంటే వీడియోలో సౌండ్ ఉండదు.','Off = no sound in videos.'],
 'Mic gain':['మైక్ వాల్యూమ్','సౌండ్ తక్కువగా ఉంటే పెంచండి.','Raise if the sound is too quiet.'],
 'Wind cut (140 Hz high-pass)':['గాలి శబ్దం తగ్గింపు','బయట గాలిలో వచ్చే "బుస్" శబ్దం తగ్గిస్తుంది.','Reduces wind rumble.'],
 'Microphone source':['మైక్ ఎంపిక','బ్లూటూత్ / వైర్డ్ మైక్ ఉంటే ఇక్కడ ఎంచుకోండి.','Pick an external mic.'],
 'Limiter (protects against clipping)':['లిమిటర్','పెద్ద శబ్దం వచ్చినా సౌండ్ పగలకుండా కాపాడుతుంది.','Stops loud sounds from distorting.'],
 'Headphone monitoring (headphones only, speakers feed back)':['హెడ్‌ఫోన్ మానిటర్','రికార్డ్ అవుతున్న సౌండ్ హెడ్‌ఫోన్లలో వినండి (స్పీకర్‌లో వద్దు).','Listen on headphones only.'],
 'Monitor volume':['మానిటర్ వాల్యూమ్','',''],
 'Peak level in dBFS (2 s hold)':['సౌండ్ లెవెల్ (dB)','−12 నుండి −6 మధ్య మంచిది; 0 దగ్గర సౌండ్ పగులుతుంది.','−12 to −6 is good; near 0 distorts.'],
 'File prefix (A-Z, 0-9)':['ఫైల్ పేరు మొదలు','',''],'Scene':['సీన్ నంబర్','',''],'Next take':['తర్వాతి టేక్','',''],'Reset take to 1':['టేక్ 1 కి రీసెట్','',''],
 'Digital clapperboard at the start of each take':['డిజిటల్ క్లాప్‌బోర్డ్','ప్రతి టేక్ మొదట్లో సినిమా క్లాప్‌బోర్డ్ + బీప్ (ఎడిటింగ్‌లో సౌండ్ సింక్‌కి).','Clapperboard and beep at the start of each take.'],
 'Focus point A (m)':['ఫోకస్ పాయింట్ A (మీ.)','',''],'Focus point B (m)':['ఫోకస్ పాయింట్ B (మీ.)','',''],'Pull duration':['పుల్ సమయం','',''],
 'Run focus pull A → B':['ఫోకస్ పుల్ A → B','సినిమాల్లో లాగా ఫోకస్ ఒక వస్తువు నుండి మరొకదానికి మెల్లగా మారుతుంది (మాన్యువల్ ఫోకస్ ఉన్న ఫోన్లలో).','Smoothly shifts focus between two distances.'],
 'Zoom ramp target':['జూమ్ లక్ష్యం','',''],'Ramp duration':['జూమ్ సమయం','',''],'Run zoom ramp':['స్మూత్ జూమ్','మెల్లగా, సమానంగా జూమ్ అవుతుంది.','A smooth, even zoom.'],'Stop motion':['ఆపు','',''],
 'Rack focus queue points':['రాక్ ఫోకస్ పాయింట్లు','',''],'Time per move':['ఒక్కో మార్పు సమయం','',''],'Hold at each point':['ప్రతి పాయింట్ వద్ద ఆగే సమయం','',''],
 'Run queue when recording starts (after slate)':['రికార్డింగ్‌తో ఆటోమేటిక్‌గా','',''],'Run focus queue':['ఫోకస్ క్యూ ప్లే','',''],'Stop focus queue':['ఫోకస్ క్యూ ఆపు','',''],
 'Sound trigger (clap = shutter)':['చప్పట్లకు షట్టర్','చప్పట్లు కొడితే ఫోటో/రికార్డ్ మొదలవుతుంది.','A clap presses the shutter.'],
 'Sound trigger in photo mode only':['ఫోటో మోడ్‌లో మాత్రమే','',''],'Sound threshold':['శబ్దం స్థాయి','',''],
 'Motion trigger (photo mode)':['కదలికకు ఫోటో','ఫ్రేమ్‌లో ఏదైనా కదిలితే ఫోటో (పక్షులు, జంతువులు).','A photo when something moves.'],'Motion sensitivity':['కదలిక సెన్సిటివిటీ','',''],
 'Show teleprompter':['టెలిప్రాంప్టర్','కెమెరాకి మాట్లాడేటప్పుడు స్క్రిప్ట్ స్క్రీన్‌పై కదులుతుంది (రికార్డ్ కాదు).','Your script scrolls on screen (not recorded).'],
 'Start scrolling when recording starts':['రికార్డింగ్‌తో స్క్రోల్ మొదలు','',''],'Scroll speed':['స్క్రోల్ వేగం','',''],'Text size':['అక్షరాల సైజు','',''],
 'Mirror text (beam splitter rigs)':['అక్షరాలు అద్దంలా','',''],'Play / pause scroll':['స్క్రోల్ ప్లే / పాజ్','',''],'Restart from top':['మొదటి నుండి','',''],
 'Burn overlays into the recording (heavier at 4K)':['వీడియోపై సమాచారం ముద్రించు','టైమ్‌కోడ్, సీన్/టేక్ వంటివి వీడియోపైనే రాస్తుంది (రివ్యూ కాపీల కోసం).','Writes timecode and scene/take onto the video.'],
 'Timecode (time of day + record run)':['టైమ్‌కోడ్','',''],'Slate (prefix, scene, take, date)':['సీన్ / టేక్ / తేదీ','',''],'Record with the monitor look':['మానిటర్ లుక్‌తో','',''],
 'Keep screen awake':['స్క్రీన్ ఆఫ్ కాకుండా','షూటింగ్‌లో స్క్రీన్ ఆరిపోదు.','The screen stays on while shooting.'],
 'Vibrate on shutter':['షట్టర్‌కి వైబ్రేషన్','',''],'Clean monitor (hide parameter strip)':['క్లీన్ స్క్రీన్','',''],'Toggle fullscreen':['ఫుల్ స్క్రీన్','',''],
 'Show live preview fps (red = dropping frames)':['లైవ్ fps చూపించు','ఎరుపు = ఫోన్ వేగం సరిపోవడం లేదు.','Red = the phone cannot keep up.'],
 'Show time-of-day timecode':['టైమ్‌కోడ్ చూపించు','',''],
 'Monitor stream quality':['మానిటర్ స్ట్రీమ్ క్వాలిటీ','',''],'Send the graded picture (LUT & effects)':['లుక్‌తో పంపు','',''],
 'Look strength':['లుక్ తీవ్రత','లుక్ ఎంత బలంగా ఉండాలో. 100% = పూర్తి.','How strong the look is.'],
 'Background blur (5D portrait)':['బ్యాక్‌గ్రౌండ్ బ్లర్ (5D లుక్)','వ్యక్తి షార్ప్‌గా, వెనుక భాగం బ్లర్: పెద్ద కెమెరా లెన్స్ లాగా.','Sharp subject, blurred background like a big lens.'],
 'Background blur method':['బ్లర్ పద్ధతి','AI: వ్యక్తిని గుర్తించి వెనుక బ్లర్ (మొదటిసారి ఇంటర్నెట్ కావాలి). లెన్స్: ఫోకస్ పాయింట్ చుట్టూ షార్ప్, అంచులు బ్లర్.','AI finds the person (needs internet once); Lens keeps the area around the focus point sharp.'],
 'Sharp area size (lens blur)':['షార్ప్ ప్రాంతం సైజు','లెన్స్ బ్లర్‌లో ఫోకస్ చుట్టూ ఎంత భాగం షార్ప్‌గా ఉండాలో.','How much stays sharp around the focus point.'],
 'Cinema bars (recorded)':['సినిమా బార్స్','పైన, కింద నల్లని పట్టీలు: థియేటర్ సినిమా లాగా. ఫైల్‌లో వస్తాయి.','Black bars like a theatre film; recorded.'],
 'Record with the look (video and photos)':['లుక్‌తో రికార్డ్','ఆన్: లుక్ వీడియోలో, ఫోటోలో వస్తుంది. ఆఫ్: స్క్రీన్‌పై మాత్రమే.','On: the look is in your files. Off: screen only.'],
 'Before / after split (preview only)':['ముందు / తర్వాత పోలిక','ఎడమ సగం అసలు, కుడి సగం లుక్‌తో.','Left original, right with the look.'],
 'HDR-style dynamic range':['HDR-స్టైల్ (నీడలు + హైలైట్స్)','చీకటి భాగాల్లో వివరాలు తెరుస్తుంది, ఆకాశం లాంటి ప్రకాశ భాగాలు కాలిపోకుండా మృదువుగా చేస్తుంది.','Opens the shadows and softens bright highlights.'],
 'Night noise reduction':['రాత్రి నాయిస్ తగ్గింపు','తక్కువ వెలుతురులో వచ్చే గ్రెయిన్స్/చుక్కలు తగ్గిస్తుంది. ఫోన్ స్థిరంగా ఉంటే బాగా పనిచేస్తుంది.','Cleans low-light noise; best with a steady phone.'],
 'Clarity (local contrast)':['క్లారిటీ','వివరాలు, టెక్స్చర్ స్పష్టంగా కనిపిస్తాయి.','Makes detail and texture stand out.'],
 'Sharpness':['షార్ప్‌నెస్','అంచులు షార్ప్. ఎక్కువ పెడితే కృత్రిమంగా కనిపిస్తుంది.','Edge sharpening; too much looks fake.'],
 'Pro-mist glow':['ప్రో-మిస్ట్ గ్లో','లైట్ల చుట్టూ మృదువైన మెరుపు: సినిమా ఫిల్టర్ లాగా.','A soft glow around lights, like a cinema filter.'],
 'Film halation':['ఫిల్మ్ హాలేషన్','ప్రకాశ అంచుల చుట్టూ ఎరుపు-నారింజ మెరుపు (ఫిల్మ్ కెమెరా లాగా).','Red-orange glow around bright edges, like film.'],
 'Halation threshold':['హాలేషన్ ఎక్కడ మొదలు','',''],
 'Anamorphic streak flare':['అనామార్ఫిక్ ఫ్లేర్','లైట్ల నుండి అడ్డంగా గీత: హాలీవుడ్ సినిమా లుక్.','Horizontal light streaks, Hollywood style.'],
 'Flare colour':['ఫ్లేర్ రంగు','',''],
 'Film grain':['ఫిల్మ్ గ్రెయిన్','ఫిల్మ్ లాంటి సన్నని గ్రెయిన్: డిజిటల్ "ప్లాస్టిక్" లుక్ పోతుంది.','Fine film grain; removes the plastic digital look.'],
 'Vignette':['విగ్నెట్','అంచులు కొంచెం చీకటి: చూపు మధ్యకు వెళ్తుంది.','Darker corners draw the eye to the centre.'],
 'Chromatic aberration':['క్రోమాటిక్ అబరేషన్','పాత లెన్స్ లాంటి రంగు అంచులు.','Old-lens colour fringes.'],
 'Contrast':['కాంట్రాస్ట్','',''],'Saturation':['రంగు తీవ్రత','',''],'Warmth (cool ↔ warm)':['వెచ్చదనం (నీలం ↔ పసుపు)','',''],
 'Apply LUT':['LUT వాడు','LUT = సినిమా రంగుల ఫైల్ (DaVinci Resolve వంటి వాటి నుండి).','A LUT is a colour-grade file (from DaVinci Resolve etc.).'],'LUT strength':['LUT తీవ్రత','',''],
 /* v9 */
 'Skin tone protection':['చర్మం రంగు రక్షణ','బలమైన లుక్ వేసినా ముఖం రంగు సహజంగా ఉంటుంది (నారింజ/పచ్చగా మారదు).','Faces keep their natural colour under strong looks.'],
 'Subject light (portrait lighting)':['సబ్జెక్ట్ లైట్ (పోర్ట్రెయిట్ లైటింగ్)','వ్యక్తిపై మృదువైన వెచ్చని వెలుగు, వెనుక కొంచెం చీకటి: స్టూడియో లైట్ లాగా.','Soft warm light on the person, slightly darker surroundings, like a studio light.'],
 'Download Log → Rec.709 LUT (.cube)':['Log → Rec.709 LUT డౌన్‌లోడ్','Log లో తీసిన వీడియోని DaVinci Resolve / CapCut / Premiere లో సాధారణ రంగులకి మార్చే ఫైల్.','Turns Log footage back to normal colour in DaVinci Resolve, Premiere etc.'],
 'Digital stabilization':['డిజిటల్ స్టెబిలైజేషన్','చేతి వణుకు తగ్గిస్తుంది (పైకి-కిందకి, అటు-ఇటు). చిత్రం 12% జూమ్ అవుతుంది. నడుస్తూ తీసేటప్పుడు ఎక్కువ పెట్టండి.','Removes hand shake; the picture zooms in 12%. Use more when walking.'],
 'Face tracking (focus, light and blur follow the face)':['ఫేస్ ట్రాకింగ్','ముఖం చుట్టూ బాక్స్; ఫోకస్, వెలుతురు, బ్లర్, లైట్ ముఖాన్ని అనుసరిస్తాయి. మొదటిసారి ఇంటర్నెట్ కావాలి.','A box follows the face; focus, exposure, blur and light follow it. Needs internet the first time.'],
 'Timelapse interval':['టైమ్-లాప్స్ విరామం','ఎన్ని సెకన్లకు ఒక frame. మేఘాలు/ట్రాఫిక్ 1–2 సె., సూర్యాస్తమయం 5–10 సె.','Seconds between frames: clouds/traffic 1–2 s, sunsets 5–10 s.'],
 'Timelapse frame size':['టైమ్-లాప్స్ సైజు','',''],
 'Slow motion: also keep the normal-speed file':['స్లో మోషన్‌తో పాటు మామూలు ఫైల్ కూడా','ఆన్: స్లో వీడియోతో పాటు సాధారణ వేగం ఫైల్ (సౌండ్‌తో) కూడా సేవ్ అవుతుంది.','Also saves the normal-speed file (with sound).'],
 'Dual camera (picture-in-picture)':['డ్యూయల్ కెమెరా (ముందు + వెనుక)','రెండో కెమెరా చిన్న బాక్స్‌లో, వీడియోలో కూడా. ఫోన్ రెండు కెమెరాలను ఒకేసారి అనుమతిస్తేనే. బాక్స్‌ని నొక్కితే మూల మారుతుంది.','The other camera in a corner, also in the file. Only if the phone allows two cameras at once; tap the box to move it.'],
 'Picture-in-picture position':['చిన్న బాక్స్ స్థానం','',''],'Picture-in-picture size':['చిన్న బాక్స్ సైజు','',''],
 'Top right':['పైన కుడి'],'Top left':['పైన ఎడమ'],'Bottom right':['కింద కుడి'],'Bottom left':['కింద ఎడమ'],'4K (big files)':['4K (పెద్ద ఫైల్స్)'],
 /* options */
 'Off':['ఆఫ్'],'On':['ఆన్'],'Auto':['ఆటో'],'Default':['డిఫాల్ట్'],'Normal':['సాధారణం'],'Single':['ఒక్కటి'],
 'Best available (up to 4K)':['బెస్ట్ (4K వరకు)'],'4K UHD':['4K'],'Full HD 1080p':['ఫుల్ HD 1080p'],'HD 720p':['HD 720p'],
 '24 fps · cinema':['24 fps · సినిమా'],'25 fps':['25 fps'],'30 fps · normal':['30 fps · సాధారణం'],'60 fps · smooth / slow motion':['60 fps · స్మూత్ / స్లో మోషన్'],
 'Auto (best for the resolution)':['ఆటో (రిజల్యూషన్‌కి తగినది)'],'Auto (best)':['ఆటో (బెస్ట్)'],
 'Auto: AI person, else lens':['ఆటో: AI, లేకపోతే లెన్స్'],'AI person (needs internet once)':['AI వ్యక్తి (ఒకసారి ఇంటర్నెట్)'],'Lens: sharp around the focus point':['లెన్స్: ఫోకస్ చుట్టూ షార్ప్'],
 '1.85 : 1 Flat':['1.85 : 1'],'2.39 : 1 Scope':['2.39 : 1 సినిమాస్కోప్'],'2.76 : 1 Ultra':['2.76 : 1 అల్ట్రా'],
 'Rule of thirds':['రూల్ ఆఫ్ థర్డ్స్'],'Golden ratio':['గోల్డెన్ రేషియో'],'Center cross':['మధ్య క్రాస్'],'Diagonals':['వికర్ణాలు'],
 'Blue':['నీలం'],'Amber':['కాషాయం'],'Neutral':['తటస్థం'],'3 s':['3 సె.'],'10 s':['10 సె.'],
 'IRE (classic)':['IRE (సాధారణ)'],'Stops (EL zones, 0 = 18% grey)':['Stops (EL జోన్స్)']
};
CC.t=x=>{if(!te())return x;const w=W[x];return w&&w[0]||x};
CC.hint=x=>{const w=W[x];return w?(te()?w[1]:w[2])||'':''};
const SEC={LOOK:['లుక్ వివరాలు','Look details'],CAPTURE:['రికార్డింగ్ & క్వాలిటీ','Recording & quality'],PRO:['ఎక్స్‌పోజర్ & వైట్ బ్యాలెన్స్','Exposure & white balance'],
  ASSIST:['సహాయక సాధనాలు','Assist tools'],FRAME:['ఫ్రేమింగ్','Framing'],AUDIO:['ఆడియో','Audio'],SLATE:['స్లేట్ & ఫైల్ పేర్లు','Slate & file names'],SHOTS:['షాట్ లిస్ట్','Shot list'],
  MOTION:['ఫోకస్ & జూమ్ మోషన్','Focus & zoom motion'],TRIGGER:['ఆటో ట్రిగ్గర్స్','Triggers'],PROMPTER:['టెలిప్రాంప్టర్','Teleprompter'],'BURN-IN':['వీడియోపై సమాచారం','Burn-in'],
  CHECK:['షూట్ ముందు చెక్','Pre-flight check'],REMOTE:['రిమోట్ & మల్టీ-కెమెరా','Remote & multi-camera'],APP:['యాప్','App'],SYSTEM:['సిస్టమ్','System'],
  PRESETS:['నా సెట్టింగ్స్ (ప్రీసెట్స్)','My settings (presets)'],LOG:['రికార్డింగ్ లాగ్','Capture log'],INFO:['ఫోన్ కెమెరా సమాచారం','Phone camera info']};
CC.secName=k=>{const s=SEC[k];return s?(te()?s[0]:s[1]):k};
const GROUPS=[{id:'LOOK',te:'లుక్',en:'LOOK',tabs:['LOOK']},{id:'CAMERA',te:'కెమెరా',en:'CAMERA',tabs:['CAPTURE','PRO']},{id:'MONITOR',te:'మానిటర్',en:'MONITOR',tabs:['ASSIST','FRAME']},
  {id:'AUDIO',te:'ఆడియో',en:'AUDIO',tabs:['AUDIO']},{id:'SHOOT',te:'షూటింగ్',en:'SHOOT',tabs:['SLATE','SHOTS','MOTION','TRIGGER','PROMPTER','BURN-IN','CHECK']},
  {id:'CONNECT',te:'కనెక్ట్',en:'CONNECT',tabs:['REMOTE']},{id:'APP',te:'యాప్',en:'APP',tabs:['APP','SYSTEM','PRESETS','LOG','INFO']}];
CC.groups=vis=>{
  const known=new Set(GROUPS.flatMap(g=>g.tabs)),extra=[...new Set(vis.map(t=>t.tab))].filter(t=>!known.has(t));
  return GROUPS.map(g=>({id:g.id,name:te()?g.te:g.en,tabs:g.id==='APP'?[...g.tabs,...extra]:g.tabs})).filter(g=>vis.some(t=>g.tabs.includes(t.tab)));
};
/* Easy mode shows only the essentials */
const ESS=new Set(['Lock exposure + focus + WB','Unlock all (back to Auto)','Histogram','Level horizon','Grid','Focus peaking','Zebra stripes','Keep screen awake',
  'Limiter (protects against clipping)','Pre-record buffer (keeps recording before you press)','Digital clapperboard at the start of each take']);
CC.visible=t=>S.ui==='pro'||t.ess||ESS.has(t.label)||t.tab==='APP'||t.tab==='INFO'||(t.tab==='REMOTE'&&t.type==='custom');

/* ══════════ APP tab: language, mode, guide, storage ══════════ */
T({tab:'APP',type:'custom',ess:1,render:()=>{
  const d=h('div','approw'),b=(l,on,fn)=>{const x=h('button','chip'+(on?' on':''),l);x.onclick=fn;return x};
  const r1=h('div','chips');r1.append(h('span','',tr('భాష','Language')),b('తెలుగు',te(),()=>setLang('te')),b('English',!te(),()=>setLang('en')));
  const r2=h('div','chips');r2.append(h('span','',tr('మోడ్','Mode')),b(tr('సులభం','Easy'),S.ui!=='pro',()=>setMode('easy')),b(tr('ప్రో','Pro'),S.ui==='pro',()=>setMode('pro')));
  const r3=h('div','chips');r3.append(b(tr('📖 ఎలా వాడాలి (గైడ్)','📖 How to use (guide)'),false,()=>{$('#sheet').hidden=true;help()}));
  d.append(r1,h('small','hint',tr('సులభం: అవసరమైన ఆప్షన్లు మాత్రమే. ప్రో: ISO, షట్టర్, స్కోప్స్ సహా అన్నీ.','Easy: essentials only. Pro: everything incl. ISO, shutter and scopes.')),r2,r3);
  const st=h('div','hint');d.append(st);
  (async()=>{const u=CC.disk&&CC.disk.ok&&await CC.disk.usage();
    st.textContent=CC.disk&&CC.disk.ok?tr(`రికార్డింగ్ నేరుగా ఫోన్ స్టోరేజ్‌లోకి (మెమరీ నిండదు). ఖాళీ: ${u?(u.free/1e9).toFixed(1):'?'} GB · తాత్కాలిక కాపీలు: ${u?(u.used/1e6).toFixed(0):'?'} MB`,
      `Recording goes straight to storage (no memory limit). Free: ${u?(u.free/1e9).toFixed(1):'?'} GB · temporary copies: ${u?(u.used/1e6).toFixed(0):'?'} MB`)
      :tr('ఈ బ్రౌజర్‌లో రికార్డింగ్ మెమరీలో ఉంటుంది: చాలా పొడవైన 4K టేక్స్‌కి ఆటో-స్టాప్ వాడండి.','In this browser recordings stay in memory: use auto-stop for very long 4K takes.')})();
  if(CC.disk&&CC.disk.ok){const c=b(tr('తాత్కాలిక కాపీలు తొలగించు','Clear temporary copies'),false,async()=>{if(CC.rec.on)return CC.toast(tr('రికార్డింగ్ ఆపిన తర్వాత','Stop recording first'));const n=await CC.disk.clear();CC.toast(tr(`${n} తొలగించబడ్డాయి (Downloads లోని ఫైల్స్ సురక్షితం)`,`${n} removed (files in Downloads are safe)`));CC.sheet()});const r4=h('div','chips');r4.append(c);d.append(r4)}
  return d;
}});
CC.tools.forEach(t=>{if((t.tab==='REMOTE'||t.tab==='INFO')&&t.type==='custom')t.ess=1});

/* ══════════ top bar: mode, help; LOOK strip; quality ══════════ */
const top=$('#top .r'),modeB=h('button','pill','');modeB.id='modeb';const helpB=h('button','pill','?');helpB.id='helpb';helpB.setAttribute('aria-label','Help');
top.insertBefore(helpB,$('#menu'));top.insertBefore(modeB,helpB);
modeB.onclick=()=>setMode(S.ui==='pro'?'easy':'pro');helpB.onclick=()=>help();
$('#sInfo').classList.add('qbadge');$('#sInfo').setAttribute('role','button');$('#sInfo').onclick=()=>quality();
const bar=h('div');bar.id='lookbar';const strip=h('div');strip.id='looks';const amt=h('div');amt.id='lookamt';
const ar=h('input');ar.type='range';ar.min=0;ar.max=1;ar.step=.05;const ao=h('output');amt.append(h('span','',''),ar,ao);
ar.oninput=()=>{S.lookAmt=+ar.value;ao.textContent=Math.round(S.lookAmt*100)+'%';CC.save()};
bar.append(strip,amt);$('#ctrl').insertBefore(bar,$('#bar'));
function looks(){
  strip.replaceChildren(...LK.LIST.map(L=>{const b=h('button','lchip'+(S.lookId===L.id?' on':''));b.dataset.id=L.id;b.append(h('b','',te()?L.te:L.en),h('small','',te()?L.en:''));
    b.onclick=()=>{if(!CC.grade||!CC.grade.ok)return CC.toast(tr('ఈ బ్రౌజర్‌లో లుక్స్ పనిచేయవు (WebGL2 లేదు).','Looks need WebGL2, which this browser lacks.'));CC.grade.applyLook(L.id)};return b}));
  amt.hidden=S.lookId==='natural'||S.lookId==='log'; /* Log stays at full strength, so Log → Rec.709 restores it exactly */amt.firstChild.textContent=tr('తీవ్రత','Strength');ar.value=S.lookAmt;ao.textContent=Math.round(S.lookAmt*100)+'%';
  const on=strip.querySelector('.on');if(on)on.scrollIntoView({block:'nearest',inline:'center'});
}
CC.on('look',looks);
function texts(){
  modeB.textContent=S.ui==='pro'?tr('ప్రో','PRO'):tr('సులభం','EASY');modeB.setAttribute('aria-pressed',String(S.ui==='pro'));
  const m={photo:tr('ఫోటో','PHOTO'),video:tr('వీడియో','VIDEO'),slow:tr('స్లో-మో','SLOW-MO'),lapse:tr('టైమ్-లాప్స్','TIMELAPSE')};document.querySelectorAll('#modes button').forEach(b=>b.textContent=m[b.dataset.m]);
  document.body.classList.toggle('easy',S.ui!=='pro');document.documentElement.lang=te()?'te':'en';looks();
}
function setLang(l){S.lang=l;CC.save();texts();if(!$('#sheet').hidden)CC.sheet()}
function setMode(m){S.ui=m;CC.save();texts();if(!$('#sheet').hidden)CC.sheet();CC.toast(m==='pro'?tr('ప్రో మోడ్: ISO, షట్టర్, ఫోకస్, స్కోప్స్ అన్నీ కనిపిస్తాయి','Pro mode: ISO, shutter, focus and scopes are shown'):tr('సులభ మోడ్: అవసరమైనవి మాత్రమే','Easy mode: essentials only'))}

/* ══════════ Quality sheet ══════════ */
let ov=null;const closeOv=()=>{if(ov){ov.remove();ov=null}};
function sheetBox(title){closeOv();ov=h('div','qs');const box=h('div','qbox'),hd=h('div','qhd'),x=h('button','btn','✕');x.onclick=closeOv;hd.append(h('b','',title),x);box.append(hd);ov.append(box);
  ov.onclick=e=>{if(e.target===ov)closeOv()};document.body.append(ov);return box}
function quality(){
  const box=sheetBox(tr('నాణ్యత (క్వాలిటీ)','Quality')),s=cam.st,c=cam.caps||{};
  const mw=Math.max((c.width&&c.width.max)||0,(c.height&&c.height.max)||0),mh=Math.min((c.width&&c.width.max)||0,(c.height&&c.height.max)||0),mf=(c.frameRate&&c.frameRate.max)||0;
  const p=Math.min(s.width||0,s.height||0);
  box.append(h('div','qnow',tr(`ఇప్పుడు: ${s.width||'—'}×${s.height||'—'} · ${Math.round(s.frameRate||0)} fps · ${CC.bitrate()} Mbps`,`Now: ${s.width||'—'}×${s.height||'—'} · ${Math.round(s.frameRate||0)} fps · ${CC.bitrate()} Mbps`)));
  if(CC.grade&&CC.grade.active()&&CC.lookMaxFps)box.append(h('small','hint',tr(`ఈ లుక్ వేగం (పూర్తి క్వాలిటీలో): సుమారు ${Math.round(CC.lookMaxFps)} fps`,`Look speed at full quality: about ${Math.round(CC.lookMaxFps)} fps`)));
  if(mw)box.append(h('small','hint',tr(`మీ ఫోన్ ఈ బ్రౌజర్‌కి ఇచ్చే గరిష్ఠం: ${mw}×${mh} · ${Math.round(mf)} fps`,`The most your phone gives this browser: ${mw}×${mh} · ${Math.round(mf)} fps`)));
  const row=(label,items)=>{const r=h('div','chips');r.append(h('span','',label));items.forEach(([txt,on,dis,fn,tip])=>{const b=h('button','chip'+(on?' on':''),txt);b.disabled=!!dis;if(tip)b.title=tip;b.onclick=fn;r.append(b)});box.append(r)};
  const setR=v=>{S.res=v;CC.save();cam.start();setTimeout(quality,1200)},setF=v=>{S.fps=v;CC.save();cam.start();setTimeout(quality,1200)};
  const can4k=!mw||mw>=3840;
  const R=String(S.res);
  row(tr('రిజల్యూషన్','Resolution'),[[tr('బెస్ట్','Best'),R==='max',0,()=>setR('max')],['4K',R==='4k',!can4k,()=>setR('4k')],['1080p',R==='1080',0,()=>setR('1080')],['720p',R==='720',0,()=>setR('720')]]);
  if(!can4k)box.append(h('small','hint warn',tr('ఈ ఫోన్ బ్రౌజర్‌కి 4K ఇవ్వడం లేదు (ఇది ఫోన్ / బ్రౌజర్ పరిమితి, యాప్‌ది కాదు). బెస్ట్ ఎంచుకుంటే అందుబాటులో ఉన్న గరిష్ఠం వస్తుంది.',
    'This phone does not give 4K to the browser (a phone / browser limit). Best picks the highest available.')));
  row('fps',[24,25,30,60].map(v=>[String(v),+S.fps===v,mf&&v>mf+.5,()=>setF(v)]));
  box.append(h('small','hint',tr('24 = సినిమా ఫీల్ (కెమెరా 30 ఇస్తే యాప్ 24 కి మారుస్తుంది) · 60 = స్మూత్ / స్లో మోషన్.','24 = cinema feel (converted from 30 if needed) · 60 = smooth / slow motion.')));
  row(tr('బిట్‌రేట్','Bitrate'),[[tr('ఆటో','Auto'),String(S.bit)==='auto',0,()=>{S.bit='auto';CC.save();quality()}],['50 Mbps',+S.bit===50,0,()=>{S.bit=50;CC.save();quality()}],['100 Mbps',+S.bit===100,0,()=>{S.bit=100;CC.save();quality()}]]);
  box.append(h('p','note',tr('గమనిక: బ్రౌజర్ యాప్‌కి ఫోన్ సెన్సార్ ఇచ్చే సాధారణ వీడియో మాత్రమే అందుతుంది. నిజమైన HDR (10-bit), RAW, ఫోన్ కెమెరా యాప్ నైట్ మోడ్ బ్రౌజర్‌కి అందుబాటులో లేవు. అందుకే యాప్ లుక్ ఇంజిన్ (LOOK) ద్వారా సినిమా లుక్ ఇస్తుంది.',
    'Note: a browser app receives the normal video stream from the phone. True HDR (10-bit), RAW and the phone camera app’s night mode are not available to browsers, so the LOOK engine creates the cinema look instead.')));
}
CC.openQuality=quality;

/* ══════════ Help guide ══════════ */
function help(){
  const box=sheetBox(tr('ఎలా వాడాలి','How to use'));box.classList.add('help');
  const lang=h('div','chips');const b=(l,on,fn)=>{const x=h('button','chip'+(on?' on':''),l);x.onclick=fn;return x};
  lang.append(b('తెలుగు',te(),()=>{setLang('te');help()}),b('English',!te(),()=>{setLang('en');help()}));box.append(lang);
  const sec=(t,...ps)=>{const d=h('div','hsec');d.append(h('h4','',t),...ps.map(p=>h('p','',p)));box.append(d)};
  if(te()){
    sec('1. మొదలుపెట్టడం','కింద ఫోటో / వీడియో ఎంచుకోండి, కావలసిన లుక్ నొక్కండి, తర్వాత పెద్ద బటన్ నొక్కండి. ఫైల్ ఫోన్ Downloads లో సేవ్ అవుతుంది. పక్కన ఉన్న చిన్న బాక్స్‌లో ఈ సెషన్ ఫోటోలు, వీడియోలు ఉంటాయి.');
    sec('2. బెస్ట్ క్వాలిటీ','పైన ఎడమవైపు "1080p · 30 fps" లాంటి బ్యాడ్జ్ నొక్కండి. "బెస్ట్" ఎంచుకుంటే మీ ఫోన్ బ్రౌజర్‌కి ఇచ్చే అత్యధిక క్వాలిటీ (4K వరకు) వస్తుంది. సినిమా ఫీల్ కోసం 24 fps.','మంచి వెలుతురే అసలైన క్వాలిటీ: కిటికీ వెలుగు లేదా ఎదురుగా లైట్ ఉంటే చిన్న ఫోన్ కూడా పెద్ద కెమెరా లాగా వస్తుంది.');
    sec('3. పెద్ద కెమెరా లుక్ (LOOK)','కింద ఉన్న లుక్స్ ఒక్క నొక్కుతో పని చేస్తాయి: సినిమా, బ్లాక్‌బస్టర్, 5D పోర్ట్రెయిట్ (వెనుక బ్లర్), పెళ్లి, ఫిల్మ్, రాత్రి మొదలైనవి. "తీవ్రత" స్లైడర్‌తో ఎంత బలంగా ఉండాలో మార్చండి.','ఈ లుక్స్ వీడియోలో, ఫోటోలో రెండింటిలో వస్తాయి. సెట్టింగ్స్ → లుక్ లో ప్రతి ఎఫెక్ట్ (HDR-స్టైల్, గ్రెయిన్, బ్లర్, సినిమా బార్స్) విడిగా మార్చవచ్చు.');
    sec('4. ఫోకస్ & వెలుతురు','స్క్రీన్‌పై tap చేస్తే అక్కడ ఫోకస్. స్క్రీన్‌ని నొక్కి పట్టుకుంటే వెలుతురు, ఫోకస్, రంగు లాక్ అవుతాయి (షాట్ మధ్యలో మారకుండా). రెండు వేళ్లతో జూమ్. 0.5× / 1× / 2× బటన్లతో లెన్స్ మార్చండి.');
    sec('5. సౌండ్','సెట్టింగ్స్ (⚙) → ఆడియో → మైక్ ఆన్. బయట గాలి ఉంటే "గాలి శబ్దం తగ్గింపు". మాట్లాడే వ్యక్తికి ఫోన్ దగ్గరగా ఉంటే సౌండ్ బాగుంటుంది.');
    sec('6. స్టెడీ షాట్స్','రెండు చేతులతో పట్టుకుని మోచేతులు శరీరానికి ఆనించండి. మానిటర్‌లో "లెవెల్" ఆన్ చేయండి. రాత్రి లుక్ ఫోన్ కదలకుండా ఉంటే ఇంకా బాగా పనిచేస్తుంది.');
    sec('స్లో మోషన్ & టైమ్-లాప్స్','కింద "స్లో-మో" ఎంచుకుంటే యాప్ 60 fps (ఫోన్ ఇస్తే 120) లో రికార్డ్ చేసి, ఆపినప్పుడు 2× (లేదా 4×) నెమ్మదిగా ఉన్న వీడియో తయారు చేస్తుంది. "టైమ్-లాప్స్": ఫోన్‌ని కదలకుండా పెట్టి మొదలుపెట్టండి; ఆపినప్పుడు వేగంగా నడిచే వీడియో వస్తుంది.');
    sec('స్టెబిలైజేషన్, ఫేస్ ట్రాకింగ్, డ్యూయల్ కెమెరా','సెట్టింగ్స్ → కెమెరా: "డిజిటల్ స్టెబిలైజేషన్" చేతి వణుకు తగ్గిస్తుంది. "ఫేస్ ట్రాకింగ్" ఫోకస్‌ని ముఖంపై ఉంచుతుంది. "డ్యూయల్ కెమెరా" ముందు, వెనుక రెండింటినీ ఒకేసారి చూపిస్తుంది (ఫోన్ అనుమతిస్తేనే).');
    sec('కలర్ గ్రేడింగ్ (Log)','"Log" లుక్ ఎడిటింగ్ కోసం ఫ్లాట్ వీడియో ఇస్తుంది. ఎడిటర్‌లో "Log → Rec.709" నొక్కితే లేదా డౌన్‌లోడ్ చేసిన LUT ని DaVinci Resolve లో వాడితే సాధారణ రంగులు తిరిగి వస్తాయి. ప్రో మోడ్‌లో కలర్ వీల్స్‌తో నీడలు/మధ్య/ప్రకాశం రంగులు మార్చవచ్చు.');
    sec('7. ప్రో మోడ్','పైన "సులభం" బటన్ నొక్కితే ప్రో మోడ్: ISO, షట్టర్, మాన్యువల్ ఫోకస్ (ఫోన్ అనుమతిస్తే), జీబ్రా, స్కోప్స్, క్లాప్‌బోర్డ్, షాట్ లిస్ట్ అన్నీ కనిపిస్తాయి.');
    sec('8. మల్టీ-కెమెరా & ఎడిటింగ్','సెట్టింగ్స్ → కనెక్ట్: "స్టూడియో" తెరిచి 6 ఫోన్ల వరకు జత చేయండి, ఒకేసారి రికార్డ్ చేయండి. "ఎడిటర్" లో యాంగిల్స్ కట్ చేసి సినిమా ఎక్స్‌పోర్ట్ చేయండి.');
    sec('9. నిజాయితీగా: ఏది సాధ్యం కాదు','బ్రౌజర్ యాప్‌కి ఫోన్ కెమెరా ఇచ్చే సాధారణ వీడియో మాత్రమే అందుతుంది. నిజమైన HDR (10-bit), RAW, ఫోన్ కెమెరా యాప్ ప్రత్యేక మోడ్స్ బ్రౌజర్‌కి అందుబాటులో లేవు. 4K కూడా ఫోన్ బ్రౌజర్‌కి ఇస్తేనే వస్తుంది. "4D" సినిమా హాల్ ఎఫెక్ట్ (కదిలే సీట్లు), కెమెరా ఫార్మాట్ కాదు. "5D" అంటే Canon 5D కెమెరా లుక్: దాన్ని "5D పోర్ట్రెయిట్" లుక్ ఇస్తుంది.');
  }else{
    sec('1. Getting started','Choose Photo or Video, tap a look, then press the big button. Files are saved to your Downloads. The small box next to the button holds this session’s photos and videos.');
    sec('2. Best quality','Tap the badge at the top left (like “1080p · 30 fps”). “Best” picks the highest quality your phone gives the browser (up to 4K). Use 24 fps for a cinema feel.','Good light is real quality: window light or a light in front of the subject makes a small phone look like a big camera.');
    sec('3. Big-camera look (LOOK)','The looks at the bottom work with one tap: Cinema, Blockbuster, 5D portrait (blurred background), Wedding, Film, Night and more. Use “Strength” to set how strong it is.','Looks are applied to videos and photos. Settings → LOOK lets you adjust every effect (HDR-style, grain, blur, cinema bars).');
    sec('4. Focus & exposure','Tap the screen to focus there. Long-press to lock brightness, focus and colour. Pinch to zoom; use 0.5× / 1× / 2× to change lens.');
    sec('5. Sound','Settings (⚙) → Audio → Microphone on. Use Wind cut outdoors. Keep the phone close to the person speaking.');
    sec('6. Steady shots','Hold with both hands, elbows against your body, and turn on Level in Monitor. The Night look works best when the phone is still.');
    sec('Slow motion & timelapse','Choose SLOW-MO: the app records at 60 fps (120 where the phone allows) and, when you stop, makes a 2× (or 4×) slower video. TIMELAPSE: keep the phone still and start; when you stop, you get a fast-moving video.');
    sec('Stabilization, face tracking, dual camera','Settings → Camera: Digital stabilization removes hand shake; Face tracking keeps focus on the face; Dual camera shows the front and back cameras together (where the phone allows it).');
    sec('Colour grading (Log)','The Log look records flat video for grading. In the editor press “Log → Rec.709”, or use the downloadable LUT in DaVinci Resolve, to get normal colour back. Pro mode has colour wheels for shadows, midtones and highlights.');
    sec('7. Pro mode','Tap “EASY” at the top to switch to Pro: ISO, shutter, manual focus (where the phone allows), zebra, scopes, clapperboard, shot list.');
    sec('8. Multi-camera & editing','Settings → Connect: open the Studio to link up to 6 phones and record together, then cut the angles in the Editor and export the film.');
    sec('9. Honestly: what is not possible','A browser app receives the normal video stream from the phone camera. True HDR (10-bit), RAW and the phone camera app’s special modes are not available to browsers. 4K is available only when the phone gives it to the browser. “4D” is a cinema-hall effect (moving seats), not a camera format. “5D” means the Canon 5D camera look, which the “5D portrait” look recreates.');
  }
  const go=h('button','btn acc',tr('సరే, మొదలుపెడదాం','OK, let’s start'));go.onclick=closeOv;box.append(go);
}
CC.help=help;

/* ══════════ warn when the phone cannot keep up with a look at this quality ══════════ */
let slow=0,warned=false;
setInterval(()=>{
  if(!CC.rec.on){slow=0;warned=false;return}
  const tgt=Math.min(+S.fps||30,cam.st.frameRate||30);
  if(CC.grade&&CC.grade.active()&&CC.lookFps&&CC.lookFps<tgt*.72){if(++slow>=2&&!warned){warned=true;
    CC.toast(tr('ఈ ఫోన్ ఈ లుక్‌ని ఈ క్వాలిటీలో పూర్తి వేగంతో చేయలేకపోతోంది. స్మూత్ వీడియో కోసం 1080p ఎంచుకోండి లేదా లుక్ తీవ్రత తగ్గించండి.','This phone cannot run this look at full speed at this quality. For smooth video choose 1080p or lower the look strength.'),7000)}}
  else slow=0;
},2000);

/* before recording: if this phone cannot render the chosen look at the chosen quality fast enough, say so and offer 1080p */
let pb=null,benchT=0;CC.lookMaxFps=0;
const hidePerf=()=>{if(pb){pb.remove();pb=null}};
function perfCheck(){
  clearTimeout(benchT);benchT=setTimeout(()=>{
    hidePerf();if(CC.rec.on||!CC.grade||!CC.grade.active())return;
    const s=cam.st,p=Math.min(s.width||0,s.height||0),tgt=Math.min(+S.fps||30,s.frameRate||30);if(!p)return;
    const f=CC.grade.bench();CC.lookMaxFps=f;if(!f||p<1100||f>=tgt*.85||S.perfOk===S.lookId+p)return;
    pb=h('div');pb.id='perfb';
    pb.append(h('div','',tr(`ఈ ఫోన్ "${(LK.get(S.lookId)||{te:''}).te}" లుక్‌ని ${p>=2000?'4K':p+'p'} లో సెకనుకు సుమారు ${Math.max(1,Math.round(f))} frames మాత్రమే చేయగలదు (కావలసింది ${Math.round(tgt)}). వీడియో ఆగి ఆగి రావచ్చు.`,
      `This phone can render the "${(LK.get(S.lookId)||{en:''}).en}" look at ${p>=2000?'4K':p+'p'} at about ${Math.max(1,Math.round(f))} frames per second (needed: ${Math.round(tgt)}). Video may stutter.`)));
    const r=h('div','chips'),a=h('button','chip on',tr('1080p కి మార్చు (స్మూత్)','Switch to 1080p (smooth)')),b=h('button','chip',tr('ఇలానే ఉంచు','Keep as is'));
    a.onclick=()=>{hidePerf();S.res='1080';CC.save();cam.start()};b.onclick=()=>{S.perfOk=S.lookId+p;CC.save();hidePerf()};
    r.append(a,b);pb.append(r);$('#stage').append(pb);
  },900);
}
CC.on('look',perfCheck);CC.on('start',()=>{hidePerf();perfCheck()});CC.on('rec',()=>{if(CC.rec.on)hidePerf()});
texts();
CC.on('start',()=>{if(!S.seenHelp){S.seenHelp=true;CC.save();setTimeout(help,700)}});
CC.tools.sort((a,b)=>(a.tab==='INFO')-(b.tab==='INFO'));
})();
