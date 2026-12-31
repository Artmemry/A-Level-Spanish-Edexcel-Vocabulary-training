/* =====================================================================
   BBA DOCX — a Word file made in the browser, offline, no library.
   Used by the activity kits and the vocabulary trainers for the
   student "revision sheet" downloads.

     var d = BBADocx.create();
     d.h1("Title"); d.h2("Section"); d.h3("Sub-section");
     d.p("plain text");  d.p([{t:"bold", b:1}, " then ", {t:"red", color:"A5281B"}]);
     d.p("small grey note", {size:9, color:"6E6E6E"});
     d.bullet(["a ", {t:"bold", b:1}]);
     d.table([["French","English"],["la tierra","land"]], {head:true, widths:[50,50]});
     d.save("file name.docx");

   A4, narrow margins, Calibri 11. A run may carry b, i, u, color (hex),
   size (pt), highlight ("yellow"…). Text keeps line breaks (\n).
   ===================================================================== */
(function(){
"use strict";
if (window.BBADocx) return;
var enc = new TextEncoder();
function x(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,""); }
function run(r){
  if (typeof r === "string" || typeof r === "number") r = {t:String(r)};
  var pr = "";
  if (r.b) pr += "<w:b/>"; if (r.i) pr += "<w:i/>"; if (r.u) pr += '<w:u w:val="single"/>';
  if (r.color) pr += '<w:color w:val="'+r.color+'"/>';
  if (r.size) pr += '<w:sz w:val="'+Math.round(r.size*2)+'"/><w:szCs w:val="'+Math.round(r.size*2)+'"/>';
  if (r.highlight) pr += '<w:highlight w:val="'+r.highlight+'"/>';
  var parts = String(r.t==null?"":r.t).split("\n"), out = "";
  for (var i=0;i<parts.length;i++){
    if (i) out += "<w:r>"+(pr?"<w:rPr>"+pr+"</w:rPr>":"")+"<w:br/></w:r>";
    if (parts[i] !== "") out += "<w:r>"+(pr?"<w:rPr>"+pr+"</w:rPr>":"")+'<w:t xml:space="preserve">'+x(parts[i])+"</w:t></w:r>";
  }
  return out;
}
function runs(c, o){
  o = o || {};
  var a = Array.isArray(c) ? c : [c];
  return a.map(function(r){
    if (o.size || o.color || o.b || o.i){
      if (typeof r === "string" || typeof r === "number") r = {t:String(r)};
      r = Object.assign({}, {size:o.size, color:o.color, b:o.b, i:o.i}, r);
    }
    return run(r);
  }).join("");
}
function para(c, o){
  o = o || {};
  var pp = "";
  if (o.style) pp += '<w:pStyle w:val="'+o.style+'"/>';
  if (o.keepNext) pp += "<w:keepNext/>";
  if (o.indent) pp += '<w:ind w:left="'+o.indent+'" w:hanging="'+(o.hanging||0)+'"/>';
  pp += '<w:spacing w:before="'+(o.before||0)+'" w:after="'+(o.after==null?80:o.after)+'"/>';
  if (o.shade) pp += '<w:shd w:val="clear" w:color="auto" w:fill="'+o.shade+'"/>';
  return "<w:p><w:pPr>"+pp+"</w:pPr>"+runs(c, o)+"</w:p>";
}
function table(rows, o){
  o = o || {};
  var total = o.total || 10466, n = rows.length ? rows[0].length : 1;
  var w = (o.widths || rows[0].map(function(){ return 100/n; })).map(function(p){ return Math.round(total*p/100); });
  var b = '<w:tblBorders>'+["top","left","bottom","right","insideH","insideV"].map(function(s){
    return '<w:'+s+' w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/>'; }).join("")+'</w:tblBorders>';
  var out = '<w:tbl><w:tblPr><w:tblW w:w="'+total+'" w:type="dxa"/>'+b+
    '<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="60" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+
    w.map(function(v){ return '<w:gridCol w:w="'+v+'"/>'; }).join("")+'</w:tblGrid>';
  rows.forEach(function(r, ri){
    var head = o.head && ri === 0;
    out += "<w:tr>"+(head?'<w:trPr><w:tblHeader/></w:trPr>':'<w:trPr><w:cantSplit/></w:trPr>');
    r.forEach(function(c, ci){
      out += '<w:tc><w:tcPr><w:tcW w:w="'+w[ci]+'" w:type="dxa"/>'+(head?'<w:shd w:val="clear" w:color="auto" w:fill="E8EEF5"/>':'')+'</w:tcPr>'+
        para(c, {after:0, b: head ? 1 : 0, size: o.size})+'</w:tc>';
    });
    out += "</w:tr>";
  });
  return out + "</w:tbl>" + para("", {after:0, size:2});
}
/* ---- zip (stored, no compression) ---- */
var CRC = (function(){ var t=[]; for(var n=0;n<256;n++){ var c=n; for(var k=0;k<8;k++) c = c&1 ? 0xEDB88320^(c>>>1) : c>>>1; t[n]=c>>>0; } return t; })();
function crc32(u){ var c = 0xFFFFFFFF; for (var i=0;i<u.length;i++) c = CRC[(c^u[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
function zip(files){
  var chunks = [], cen = [], off = 0;
  function u16(v){ return [v&255, (v>>>8)&255]; }
  function u32(v){ return [v&255, (v>>>8)&255, (v>>>16)&255, (v>>>24)&255]; }
  files.forEach(function(f){
    var name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
    var loc = [].concat([0x50,0x4b,0x03,0x04], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21),
      u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
    chunks.push(new Uint8Array(loc), name, data);
    cen.push([[].concat([0x50,0x4b,0x01,0x02], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21),
      u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off)), name]);
    off += loc.length + name.length + data.length;
  });
  var cstart = off, clen = 0;
  cen.forEach(function(c){ var h = new Uint8Array(c[0]); chunks.push(h, c[1]); clen += h.length + c[1].length; });
  chunks.push(new Uint8Array([].concat([0x50,0x4b,0x05,0x06], u16(0), u16(0), u16(files.length), u16(files.length), u32(clen), u32(cstart), u16(0))));
  return new Blob(chunks, {type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
}
var STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'+
 '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:sz w:val="@SZ@"/><w:szCs w:val="@SZ@"/><w:lang w:val="en-GB"/></w:rPr></w:rPrDefault>'+
 '<w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="@LN@" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>'+
 '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>'+
 '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="120" w:after="80"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="14283F"/><w:sz w:val="34"/></w:rPr></w:style>'+
 '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:color w:val="1F4E79"/><w:sz w:val="28"/></w:rPr></w:style>'+
 '<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="160" w:after="40"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:color w:val="1F4E79"/><w:sz w:val="23"/></w:rPr></w:style>'+
 '</w:styles>';
function create(opt){
  opt = opt || {};
  var body = [], BASE = Math.round((opt.size||11)*2);
  var d = {
    h1: function(t){ body.push(para(t, {style:"Heading1"})); return d; },
    h2: function(t){ body.push(para(t, {style:"Heading2"})); return d; },
    h3: function(t){ body.push(para(t, {style:"Heading3"})); return d; },
    p:  function(c, o){ body.push(para(c, o)); return d; },
    bullet: function(c, o){ o = Object.assign({indent:360, hanging:240}, o||{});
      body.push(para([{t:"•  "}].concat(Array.isArray(c)?c:[c]), o)); return d; },
    table: function(rows, o){ if (rows && rows.length) body.push(table(rows, o)); return d; },
    blob: function(){
      var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+
        body.join("")+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="'+(opt.margin||720)+'" w:right="'+(opt.margin||720)+'" w:bottom="'+(opt.margin||720)+'" w:left="'+(opt.margin||720)+'" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body></w:document>';
      return zip([
        {name:"[Content_Types].xml", data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'},
        {name:"_rels/.rels", data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'},
        {name:"word/_rels/document.xml.rels", data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'},
        {name:"word/styles.xml", data:STYLES.replace(/@SZ@/g, String(BASE)).replace(/@LN@/g, String(opt.line||259))},
        {name:"word/document.xml", data:doc}
      ]);
    },
    save: function(name){
      var b = d.blob(), a = document.createElement("a");
      a.href = URL.createObjectURL(b); a.download = String(name||"revision.docx").replace(/[\\\/:*?"<>|]+/g,"-");
      document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      return b;
    }
  };
  return d;
}
window.BBADocx = {create:create};
})();

/* Le Lexique / El Léxico — engine v3 · Dec 2026: coaching (hints and follow-up questions), plural-tolerant meanings
   Shared logic; language-specific parts live only in CFG and T blocks.
   v3 additions: direction-split SRS, dictation (TTS), leech deck, exam mode,
   weekly assignment, per-lesson export (code v2), print support.
*/
(function(){
"use strict";

/*CFG-START*/
const CFG={
  key:"es",                       // corpus field with target-language variants
  ls:"lexico-es-v1",              // storage key (kept from v2 for migration)
  prefix:"LEXES3.",               // export code prefix (payload v2)
  ttsLang:"es-ES",
  artRe:/^(el |la |los |las |un |una |unos |unas |lo )/,
  accents:["á","é","í","ó","ú","ñ","ü","¡","¿"],
  stop:"el la los las un una unos unas de del al a en y e o u que se lo le les me te nos os su sus mi mis tu tus es son ser estar esta estan como por para con sin mas muy ya he ha han hay tan todo toda todos todas sobre hasta desde entre cuando donde aqui alli este esta esto ese esa eso",
  FORMS_URL:"https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=dBTLADSljUaCn2NuzjLCTEWSzXdNOvRDicS2YScslGFUMzhIUlZJRThXRUQ3RTVQMlFUUFk2UTJWNyQlQCNjPTEu",
  /* One click instead of a paste.
     In MS Forms: ... > Get a link to fill in as the teacher, then Get pre-filled
     answer. Type anything into the name box and the code box, press Get link, and
     the URL you are handed carries one "&rXXXXXXXX=" pair per question. Paste the
     token of the NAME question below, and the token of the CODE question into
     FORMS_FIELD_CODE. While either is empty the student is asked to paste instead,
     which still works but costs them a step. */
  FORMS_FIELD_NAME:"r08cab71007074f60a012ed77717b62d2",   // empty = code is copied and pasted by hand
  /* Optional. Paste the URL of a Power Automate "When an HTTP request is received"
     flow here and a signalled answer is posted to it silently. Empty = nothing is sent. */
  ALERT_URL:"",
  /* Optional. The field id of one extra question on the Forms form, which then
     carries the report in words instead of inside the code. */
  FORMS_FIELD_FLAG:"r93f547c6c0984f949ff3e2c266090969",
  FORMS_FIELD_CODE:"rbd3a09625c5c42399a03efd42ac1d5fa"
};
/*CFG-END*/

/*T-START*/
/* Two languages, one rule.
   SPANISH for the words a student meets every lesson and should own: the tabs,
   the buttons, the labels — enviar, atrás, salir, empezar la lección,
   comprobar, siguiente, vistas, dominadas, precisión. Reading those IS part of
   the course.
   ENGLISH for the sentences: what a screen is asking of you, what the marking
   is telling you, and what your teacher has or has not received. Nobody should
   have to decode an explanation before they can act on it. */
const T={
  /* ── report to the teacher: the sentences are English, the buttons are not ── */
  barNever:"Your teacher has not received anything from you yet.",
  barWaiting:(n,ago)=>"Sent "+ago+" · "+n+" activit"+(n>1?"ies":"y")+" not sent since then.",
  barClear:ago=>"Sent to your teacher "+ago+" · nothing waiting.",
  barUnsent:n=>n+" activit"+(n>1?"ies":"y")+" still to send.",
  barSend:"Send now",
  barSending:"Opening the form…",
  agoNow:"a moment ago",
  agoMin:n=>n+" minute"+(n>1?"s":"")+" ago",
  agoHour:n=>n+" hour"+(n>1?"s":"")+" ago",
  agoDay:n=>n+" day"+(n>1?"s":"")+" ago",
  sendPanelTitle:"Send to my teacher",
  sendPanelWhat:(seen,mast,acc)=>"Your teacher will see: "+seen+" words seen, "+mast+" mastered, "+acc+" % accuracy.",
  sendPanelHow:"The form opens with your name and your code already filled in — you just press Submit.",
  sendPanelHowPaste:"Your code is copied for you and the form opens: paste it into the “Code” box and press Submit.",
  sendPanelGo:"Send to my teacher",
  sendPanelDone:"Sent ✓",
  sendPanelThanks:"Sent. Your teacher will see it in their list.",
  sendPanelLater:"You can also send it later from Progress.",
  sendNameHint:"Put your name in so your teacher knows whose code this is.",
  flagTitle:"You flagged some answers", flagLede:"Your teacher will see them in your progress code.",
  flagSend:"Tell my teacher now", flagSent:"Sent ✓", flagAuto:"Your teacher has already been told.",
  padLabel:"Tildes y signos",
  audioLabel:"Audio", audioTitle:"Say the Spanish word automatically",
  audioTest:"audio activado",
  voiceLabel:"Voz", voiceHint:"★ = the best voice this device offers. Try the others if you don't like it.",
  homeTitle:"Tus listas de vocabulario",
  homeLede:"Choose a unit, then a lesson: read the list, or practise it by typing your answers.",
  nameLabel:"Tu nombre",
  namePh:"Nombre + inicial, p. ej. Lucía G.",
  dueCard:n=>n+" palabra"+(n>1?"s":"")+" por repasar hoy",
  startReview:"Empezar el repaso →",
  unitsLabel:"Unidades",
  unitMeta:(l,w,s,m)=>`${l} ${l===1?"lección":"lecciones"} · ${w} palabras`+(s?` · ${s} vistas`:"")+(m?` · ${m} dominadas`:""),
  lessonLine:(n,t,c)=>(+n>999?t:`Lección ${n} — ${t}`)+` (${c} palabras)`,
  lessonMeta:(s,m)=>[s?`${s} vistas`:"",m?`${m} dominadas`:""].filter(Boolean).join(" · "),
  accSuffix:" % de precisión",
  list:"Lista", practise:"Practicar",
  backUnits:"← Volver a las unidades", practiseThis:"Practicar esta lista",
  print:"Imprimir",
  colTarget:"Español", colEn:"English", colStatus:"Estado",
  stMast:"dominada", stCur:"en curso", stNew:"sin ver",
  listLegend:"○ not seen · ◐ in progress · ● mastered (interval ≥ 3 weeks). Forms separated by “ ; ” are interchangeable: any of them counts as correct.",
  back:"← Atrás",
  dirLabel:"Dirección",
  dirEnFr:"Inglés → Español", dirFrEn:"Español → Inglés", dirMix:"Mixto", dirDict:"Dictado 🔊",
  dictNoTts:"Your browser has no voice — dictation is not available",
  startLesson:"Empezar la lección",
  reviewTitle:"Repaso del día",
  reviewLede:n=>`${n} card${n>1?"s":""} ${n>1?"have":"has"} come due (all units, production first). Spaced repetition chooses for you.`,
  reviewEmpty:"Nothing due just now — practise a lesson from Home, and the words will come back here at the right moment.",
  nWords:"Número de palabras", all:"Todo", start:"Empezar",
  quit:"← Salir",
  metaEnFrArt:"inglés → español (con el artículo)", metaEnFr:"inglés → español",
  metaFrEn:"español → inglés", metaDict:"dictado — escucha y escribe",
  replay:"🔊 Escuchar otra vez",
  alsoPrompt:"también: ",
  phTarget:"tu respuesta en español…", phEn:"your answer in English…",
  check:"Comprobar", next:"Siguiente →",
  genderTier:v=>"Correct — the other form works too. The list gives: “"+v+"”.",
  artSwap:v=>"Exactly right — the list gives: “"+v+"”.",
  exact:"Exactly right.", accentTier:"Right — but watch the accents.",
  artTier:"The word is right — check the article.",
  artWrong:"The article is wrong — gender counts as grammar.",
  typoTier:"Nearly — check the spelling.", wrong:"No.",
  senseTier:"Right meaning — compare your version with the one in the list.",
  selfOk:"Mi versión también vale", selfDone:"Aceptada ✓",
  phraseNear:"Right meaning — but the exact wording is the one below.",
  enTypo:"Right — small spelling slip.",
  altNote:v=>["Your answer “",v,"”"+" is also in your lists with this meaning — both count."],
  sibNote:"Also in your lists with this meaning: ",
  sessDone:"Sesión terminada", qs:"preguntas", right:"acertadas", prec:"precisión",
  toReview:"Para repasar", cont:"Continuar", seeProgress:"See my progress",
  leechTitle:"Palabras rebeldes", leechCard:n=>`${n} word${n>1?"s":""} missed again and again`,
  leechGo:"Domarlas →", leechLabel:"Rebeldes",
  examTab:"Self-check", examTitle:"Self-check",
  examLede:"Random questions from the units you choose, both directions, no corrections until the end — like a real exam. The result is kept in your code.",
  examUnits:"Unidades", examStart:"Start the self-check",
  examNeedUnits:"Choose at least one unit.",
  examDone:"Self-check finished", examScore:"nota", examWrong:"Respuestas incorrectas",
  examGiven:"tu respuesta", examNone:"(en blanco)", examAgain:"New self-check",
  taskTitle:"Tarea de la semana", taskDone:"hecha ✓", taskPending:"pendiente",
  taskFor:d=>"For "+d, taskWasDue:d=>"Was due "+d, taskCount:(n,m)=>n+" of "+m+" done",
  taskAllDone:"Task of the week done ✓", clsLabel:"Clase", clsHint:"Optional. Your teacher's task link sets it for you; change it here if it is wrong.", clsAsk:"Which class are you in?", taskGo:"Ver la tarea", taskStrip:l=>"This week: "+l,
  progressTitle:"Progress",
  progressLede:"Your progress unit by unit, the lessons that need work, and your code to send to your teacher.",
  kSeen:"words practised, out of ", kMast:"words mastered · production", kMastC:"words mastered · comprehension", kDue:"reviews due",
  kProd:"production accuracy · English → Spanish", kRec:"comprehension accuracy · Spanish → English",
  kExplain:"Comprehension means understanding the Spanish word and giving the English. Production means writing the Spanish yourself from the English — the harder skill, and the one the exam rewards. A word counts as mastered when you have answered it correctly at reviews spread over three weeks or more.",
  byUnit:"By unit",
  thUnit:"Unit", thSeen:"Words practised", thMast:"Mastered (production)", thAcc:"Accuracy", thAccC:"Comprehension accuracy", thAccP:"Production accuracy",
  weakLessons:"Lessons to work on — lowest accuracy",
  weakEmpty:"Not enough yet — practise a few lessons.",
  weakLine:(u,n)=>+n>999?"Own list":`${u} · Lesson ${n}`,
  examsHist:"Your self-checks",
  sendTitle:"Send to your teacher",
  sendFormsTxt:"Press “Send via MS Forms”: the form opens with your name and your code already filled in — you just press Submit. The code holds your statistics and the name you typed on Home, nothing else.",
  sendCopyTxt:"Copy this code and send it to your teacher (email, Teams…). It holds your statistics and the name you typed on Home, nothing else.",
  sendForms:"Send via MS Forms", copyCode:"Copy the code",
  sendPasteTxt:"Press “Send via MS Forms”: your code is copied for you and the form opens. Paste the code into the “Code” box, type your name and press Submit.",
  formsPasteHint:"Code copied. Paste it into the “Code” box on the form.",
  backup:"Back up (.json)", restore:"Restore", reset:"Reset",
  resetConfirm:"Erase all your progress in this browser? This cannot be undone.",
  restored:"Backup restored.", badFile:"File not recognised — choose a backup exported from this site.",
  noName:"(sin nombre)",
  backupFile:"lexico-progreso.json",
  sessionLabel:(u,n)=>+n>999?((UNITS[u]&&UNITS[u].lessons[u+"."+n]||{}).title||"Own list"):`${u} · Lección ${n}`, reviewLabel:"Repaso", examLabel:"Self-check",
  /* coaching (sentences English, buttons Spanish) */
  coachShow:"Ver la respuesta", coachSkip:"Ver la respuesta",
  numberTier:v=>"Right — that is the other number (singular / plural). The list gives: “"+v+"”.",
  coachSib:(w,g)=>["✓ «"+w+"» is right for “"+g+"” — it counts. Your list has another word for this: can you find it?"],
  coachBoth:"Both right — and that one is the word on your list.",
  coachGot1:"Got it — with one hint.",
  coachGot2:"Got it — with two hints, so it will come back soon.",
  coachArt:"The word is right — the article isn't. Masculine or feminine? Try again.",
  coachMeans:(w,g)=>["«"+w+"» means “"+g+"”. "],
  coachFamily:"Right word family — but not this form. ",
  coachNot:"Not that one. ",
  coachAsk:g=>["Which word means “"+g+"”? Try again."],
  coachHint:"Hint: ",
  coachAlso:g=>"  · it can also mean “"+g+"”",
  coachMore:"Still not it — here is more of it: ",
  coachRecOther:(w,t)=>["“"+w+"” would be «"+t+"». "],
  coachRecAsk:h=>["What does «"+h+"» mean? Try again."],
};
/*T-END*/

/* ───────── state & migration ───────── */
const DAY=86400000;
let S=load();
function load(){
  let s=null;
  try{ const r=localStorage.getItem(CFG.ls); if(r) s=JSON.parse(r); }catch(e){}
  if(!s) s={name:"",srs:{},sessions:[],exams:[],created:Date.now(),v:3};
  s.srs=s.srs||{}; s.sessions=s.sessions||[]; s.exams=s.exams||[]; if(s.audio===undefined)s.audio=true;
  if(!s.v||s.v<3){ // split legacy per-entry records into production/recognition
    const old=s.srs; s.srs={};
    Object.keys(old).forEach(id=>{
      if(id.indexOf("|")>=0){ s.srs[id]=old[id]; return; }
      s.srs[id+"|f"]=JSON.parse(JSON.stringify(old[id]));
      s.srs[id+"|r"]=JSON.parse(JSON.stringify(old[id]));
    });
    s.v=3;
  }
  return s;
}
function save(){ try{ localStorage.setItem(CFG.ls, JSON.stringify(S)); }catch(e){} }

/* lists brought in by a link (own-lists.js): practised like the others; in the code sent to the teacher they have a part of their own */
const OWNU=(window.OWN&&window.OWN.UNIT)||"\u0000";
const isOwn=x=>String(x||"").indexOf(OWNU+".")===0;
/* ───────── indexes ───────── */
const K=CFG.key;
const byId={}; CORPUS.forEach(e=>byId[e.id]=e);
const UNITS={}, UNIT_ORDER=[];
CORPUS.forEach(e=>{
  if(!UNITS[e.unit]){ UNITS[e.unit]={name:e.unitName, ids:[], lessons:{}, lessonOrder:[]}; UNIT_ORDER.push(e.unit); }
  const u=UNITS[e.unit]; u.ids.push(e.id);
  if(!u.lessons[e.lesson]){ u.lessons[e.lesson]={title:e.lessonTitle, ids:[]}; u.lessonOrder.push(e.lesson); }
  u.lessons[e.lesson].ids.push(e.id);
});

/* ───────── SM-2, direction-split ─────────
   rec key = `${id}|f` production (EN → target)  ·  `${id}|r` recognition (target → EN) */
function rk(id,dir){ return id+"|"+(dir==="fren"?"r":"f"); }  // dict & enfr grade production
function srsGet(k){ return S.srs[k]||(S.srs[k]={ef:2.5,int:0,reps:0,due:0,seen:0,ok:0,lapses:0}); }
/* QUESTIONS ANSWERED — the department's first measure. Every graded answer
   is tallied per day and per list, so "since the task was set" can be counted
   exactly; the all-time count is the per-card total kept by the SRS records.
   S.ans = {day:{lid:n}}; S.ansFrom marks when the tally began, so earlier
   days fall back to the session history. */
function logAns(id,delta){
  try{
    const e=byId[id]; if(!e) return;
    S.ans=S.ans||{}; if(!S.ansFrom) S.ansFrom=Date.now();
    const d=String(Math.floor(Date.now()/DAY)), L=e.lesson||"?";
    const day=S.ans[d]||(S.ans[d]={}); day[L]=Math.max(0,(day[L]||0)+delta);
    const keys=Object.keys(S.ans); if(keys.length>420) keys.sort((a,b)=>a-b).slice(0,keys.length-420).forEach(k=>delete S.ans[k]);
  }catch(err){}
}
function ansSince(since){                         /* {lid:n} answered since a date (ms) */
  const out={}; if(!since) return out;
  const d0=Math.floor(since/DAY);
  Object.keys(S.ans||{}).forEach(d=>{ if(+d<d0) return; const day=S.ans[d]; Object.keys(day).forEach(L=>out[L]=(out[L]||0)+day[L]); });
  const from=S.ansFrom||Date.now();               /* before the tally existed: the lesson sessions */
  (S.sessions||[]).forEach(x=>{ if(x.t>=since && x.t<from && x.lid && x.lid!=="exam") out[x.lid]=(out[x.lid]||0)+(x.n||0); });
  return out;
}
function srsGrade(id,dir,q){
  const r=srsGet(rk(id,dir));
  r.seen++; if(q>=3)r.ok++;
  logAns(id,1);
  if(q<3){ r.reps=0; r.int=0; r.lapses++; r.due=Date.now(); }
  else{ r.reps++;
    if(r.reps===1)r.int=1; else if(r.reps===2)r.int=6; else r.int=Math.round(r.int*r.ef);
    r.ef=Math.max(1.3, r.ef+(0.1-(5-q)*(0.08+(5-q)*0.02)));
    r.due=Date.now()+r.int*DAY;
  }
  save();
}
const recOf=(id,d)=>S.srs[id+"|"+d];
const isSeen=id=>{const f=recOf(id,"f"),r=recOf(id,"r");return (f&&f.seen>0)||(r&&r.seen>0)};
const isMastered=id=>{const f=recOf(id,"f");return f&&f.int>=21};
/* comprehension mastery: the same three-week rule, on the target → English direction */
const isMasteredC=id=>{const r=recOf(id,"r");return r&&r.int>=21};
/* answers and right answers per direction: c = comprehension (target → EN), p = production (EN → target) */
function dirStats(ids){ let cA=0,cC=0,pA=0,pC=0; ids.forEach(id=>{const r=recOf(id,"r"),f=recOf(id,"f"); if(r){cA+=r.seen;cC+=r.ok} if(f){pA+=f.seen;pC+=f.ok}});
  return {cA,cC,pA,pC,c:cA?pct(cC,cA):null,p:pA?pct(pC,pA):null}; }          // production is the exam skill
function dueDirs(id){
  const out=[]; const f=recOf(id,"f"), r=recOf(id,"r");
  if(f&&f.seen>0&&f.due<=Date.now()) out.push("enfr");
  if(r&&r.seen>0&&r.due<=Date.now()) out.push("fren");
  return out;
}
const isDue=id=>dueDirs(id).length>0;
function leeches(){
  const out=[];
  Object.keys(S.srs).forEach(k=>{
    const r=S.srs[k];
    if(r.lapses>=3 && r.int<21){
      const [id,d]=k.split("|");
      if(byId[id]) out.push({id, dir:d==="r"?"fren":"enfr", lapses:r.lapses});
    }
  });
  return out.sort((a,b)=>b.lapses-a.lapses);
}

/* ───────── utils ───────── */
const $=s=>document.querySelector(s);
function el(tag,attrs,...kids){
  const n=document.createElement(tag);
  if(attrs)for(const k2 in attrs){
    if(k2==="class")n.className=attrs[k2];
    else if(k2==="html")n.innerHTML=attrs[k2];
    else if(k2.startsWith("on"))n.addEventListener(k2.slice(2),attrs[k2]);
    else n.setAttribute(k2,attrs[k2]);
  }
  kids.flat().forEach(c=>{ if(c==null)return; n.append(c.nodeType?c:document.createTextNode(c)); });
  return n;
}
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function pct(a,b){return b?Math.round(100*a/b):0}
function stripAcc(s){return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/œ/g,"oe").replace(/æ/g,"ae")}
function normFr(s){return s.toLowerCase().replace(/’/g,"'").replace(/\s*\([^)]*\)/g,"").replace(/\s*(?:\.{2,}|…)\s*/g," ").replace(/[¡!¿?]/g,"").replace(/\s+/g," ").trim()}
function stripArt(s){return s.replace(CFG.artRe,"")}
function expandEn(s){
  return s
   .replace(/\bcan't\b/g,"cannot").replace(/\bwon't\b/g,"will not").replace(/\bshan't\b/g,"shall not")
   .replace(/\bi'm\b/g,"i am")
   .replace(/\b(he|she|it|that|this|there|here|what|who|where|when|how|one|nobody|somebody|everybody)'s\b/g,"$1 is")
   .replace(/\blet's\b/g,"let us")
   .replace(/\b(\w+)n't\b/g,"$1 not")
   .replace(/\b(\w+)'ll\b/g,"$1 will")
   .replace(/\b(\w+)'ve\b/g,"$1 have")
   .replace(/\b(\w+)'re\b/g,"$1 are")
   .replace(/\b(\w+)'d\b/g,"$1 would");
}
function normEn(s){return expandEn(s.toLowerCase().replace(/’/g,"'")).replace(/-/g," ").replace(/(\w)iz(e[sdr]?|ing|ation)\b/g,"$1is$2").replace(/\s*\([^)]*\)/g,"").replace(/\s*(?:\.{2,}|…)\s*/g," ").replace(/[!?.]+$/,"").replace(/\s+/g," ").trim()}

/* ───────── phrase marking ─────────
   Items of 4+ words (quotations, expressions) are marked on MEANING, not wording:
   content-word overlap, function words ignored, synonyms and 1-letter slips tolerated.
   Single words and short phrases keep the strict word-level rules. */
const EN_STOP=new Set(("a an the to of in on at for with by from as and or but if so than then that this these those "
 +"is are was were be been being am do does did done have has had will would shall should can could may might must "
 +"i you he she it we they me him her us them my your his its our their there here one ones s "
 +"into onto upon out over under about through across between within during after before again still just very own "
 +"all any some each every own more most much many").split(" "));
const TG_STOP=new Set(CFG.stop.split(" "));
function lightStem(w){
  return w.replace(/ies$/,"y").replace(/([^aeiou])s$/,"$1").replace(/ing$/,"").replace(/ed$/,"")
          .replace(/([a-z])\1$/,"$1");
}
function toks(s,stop){
  return String(s).split(/[^\p{L}\p{N}']+/u).map(w=>w.toLowerCase().replace(/^'+|'+$/g,""))
    .filter(w=>w&&!stop.has(w)).map(lightStem).filter(w=>w.length>1);
}
/* multi-word equivalences collapsed to one token before scoring */
const EN_MULTI=[["blow up","explode"],["blows up","explode"],["blew up","explode"],["burst","explode"],
 ["take down","lower"],["takes down","lower"],["get down","lower"],["bring down","lower"],
 ["get away","move_away"],["go away","move_away"],["step away","move_away"],["move away","move_away"],
 ["speed up","hurry"],["speeds up","hurry"],["hurry up","hurry"],["bring forward","hurry"],
 ["get up","rise"],["got up","rise"],["gets up","rise"],["stand up","rise"],
 ["keep watch","watch"],["no longer","not_now"],["any more","not_now"],["anymore","not_now"]];
function preMulti(s){ let t=" "+s+" "; EN_MULTI.forEach(([a,b])=>{ t=t.split(" "+a+" ").join(" "+b+" ") }); return t.trim(); }
const enToks=s=>toks(preMulti(normEn(s)),EN_STOP);
/* extra English token equivalences for phrase marking (meaning, not wording) */
const EN_TOKSYN=[["explode","erupt"],["sink","drown"],["sorrow","grief"],["sorrow","mourning"],["grief","mourning"],
 ["place","station"],["place","spot"],["remedy","cure"],["remedy","solution"],["gossip","rumour"],["gossip","talk"],
 ["gossip","litany"],["dishonour","shame"],["dishonour","disgrace"],["shame","disgrace"],["weakness","frailty"],
 ["sign","mark"],["watch","guard"],["storm","tempest"],["room","chamber"],["neighbour","neighbor"],
 ["darkness","dark"],["deserve","earn"],["sure","certain"],["poison","venom"],["blessed","praised"],
 ["celestial","spiritual"],["celestial","heavenly"],["sky","heaven"],["pour","spill"],["pour","tip"],
 ["reed","rush"],["shore","bank"],["pony","mare"],["pony","horse"],["thing","matter"],["mean","meaning"],
 ["sweep","wipe"],["step","pace"],["never","not"],["woman","women"],["want","love"]];
const tgToks=s=>toks(stripAcc(normFr(s)),TG_STOP);
/* token-level synonyms are built later, once the synonym layer has loaded */
const SYN_TOK={};
function tokMatch(a,b){
  if(a===b)return true;
  if(SYN_TOK[a]&&SYN_TOK[a].has(b))return true;
  /* Same root, different derivation: prosecution / prosecutor, investigation /
     investigating. Seven shared letters is long enough that "manage" and
     "manager" are not caught by it. */
  if(a.length>=8 && b.length>=8){
    let i=0; while(i<a.length && i<b.length && a[i]===b[i]) i++;
    if(i>=7) return true;
  }
  return Math.max(a.length,b.length)>=4 && levDist(a,b,1)<=1;   // phrase scoring only
}
function overlap(ansT, expT){
  if(!expT.length) return {r:0,p:0};
  const used=new Array(ansT.length).fill(false);
  let hit=0;
  expT.forEach(e=>{
    for(let i=0;i<ansT.length;i++){ if(!used[i]&&tokMatch(e,ansT[i])){used[i]=true;hit++;return} }
  });
  return {r:hit/expT.length, p:ansT.length?hit/ansT.length:0};
}
/* short expected sets are brittle: 2 content words make one miss look like 50% failure,
   so the bar eases as the expected answer gets shorter. */
function phraseBars(expLen){
  // With very few content words, partial overlap cannot distinguish a paraphrase
  // from a different sentence ("women without a man" vs "men without work"),
  // so short items demand every content word.
  if(expLen<=2) return {full:1,   part:1};
  if(expLen===3)return {full:0.75,part:0.5};
  if(expLen===4)return {full:0.6, part:0.4};
  return {full:0.65,part:0.4};
}
function isPhrase(entry){
  return entry[K].some(v=>v.trim().split(/\s+/).length>=4)
      || entry.en.some(g=>g.trim().split(/\s+/).length>=4);
}
function bestOverlap(ans, list, tokFn){
  let best={r:0,p:0};
  list.forEach(x=>{ const s=overlap(tokFn(ans), tokFn(x)); if(s.r>best.r||(s.r===best.r&&s.p>best.p)) best=s; });
  return best;
}
function stripEnLead(s){return s.replace(/^(the |a |an |to )/,"")}
/* Two English words are the same word if stripping a regular inflection from
   each leaves a shared stem of at least three letters. This accepts
   unify/unified/unifies/unifying and refuses manage/manager, person/personal. */
const EN_SUFFIX = ["","s","es","ed","d","ing","ies","ied","ying","y","ly"];
function enRoots(w){
  const out = new Set();
  EN_SUFFIX.forEach(sfx=>{
    if(!sfx){ out.add(w); return; }
    if(w.length > sfx.length + 2 && w.slice(-sfx.length) === sfx)
      out.add(w.slice(0, w.length - sfx.length));
  });
  return out;
}
function sameEnWord(a, b){
  const A=String(a).trim().split(/\s+/), B=String(b).trim().split(/\s+/);
  if(A.length !== B.length || !A.length) return false;
  for(let i=0;i<A.length;i++){
    if(A[i]===B[i]) continue;
    const ra=enRoots(A[i]), rb=enRoots(B[i]);
    let hit=false;
    ra.forEach(x=>{ if(x.length>=3 && rb.has(x)) hit=true; });
    if(!hit) return false;
  }
  return true;
}
function levDist(a,b,max){
  if(a===b)return 0;
  if(Math.abs(a.length-b.length)>max)return max+1;
  let prev=Array(b.length+1).fill(0).map((_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const cur=[i]; let rowMin=i;
    for(let j=1;j<=b.length;j++){
      cur[j]=Math.min(prev[j]+1, cur[j-1]+1, prev[j-1]+(a[i-1]===b[j-1]?0:1));
      if(cur[j]<rowMin)rowMin=cur[j];
    }
    if(rowMin>max)return max+1;
    prev=cur;
  }
  return prev[b.length];
}
/* A negating prefix is a meaning, not a slip: "employment" is not a misspelling of
   "unemployment", nor "heureux" of "malheureux". Two words that differ by exactly
   one of these are never treated as a typo. */
var NEG_PREFIX = ["un","in","im","il","ir","dis","non","mis","de","des","d\u00e9","d\u00e9s","mal","anti","a"];
function negFlip(a,b){
  var s = a.length < b.length ? a : b, l = a.length < b.length ? b : a;
  if(l.length <= s.length) return false;
  for(var i=0;i<NEG_PREFIX.length;i++){
    var p = NEG_PREFIX[i];
    if(l.length === s.length + p.length && l.slice(0,p.length) === p && l.slice(p.length) === s) return true;
  }
  return false;
}
function nearMiss(a,b){ // grammar-safe: suffix zone (last 2 chars of each word) must match exactly
  const ta=a.split(" "), tb=b.split(" ");
  if(ta.length!==tb.length) return false;
  const phraseTol=Math.max(a.length,b.length)>=12?2:1;
  let edits=0;
  for(let i=0;i<ta.length;i++){
    const wa=ta[i], wb=tb[i];
    if(wa===wb) continue;
    if(negFlip(wa,wb)) return false;                 // un- / in- / dé- is a meaning, not a typo
    if(Math.max(wa.length,wb.length)<5) return false;
    if(wa.slice(-2)!==wb.slice(-2)) return false;
    const d=levDist(wa.slice(0,-2), wb.slice(0,-2), 2);
    if(d>2) return false;
    edits+=d; if(edits>phraseTol) return false;
  }
  return edits>0 && edits<=phraseTol;
}

/* ───────── cross-acceptance indexes ───────── */
function xLexkey(s){
  s=s.toLowerCase().replace(/’/g,"'").replace(/\s*\([^)]*\)/g,"");
  s=s.replace(CFG.artRe,"");
  s=s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/œ/g,"oe").replace(/-/g," ");
  return s.replace(/\s+/g," ").trim();
}
function xCanonEn(s){
  s=s.toLowerCase().replace(/’/g,"'").replace(/-/g," ").replace(/\s*\([^)]*\)/g,"");
  s=s.replace(/^(the |a |an |to )/,"").replace(/\s*(?:\.{2,}|…)\s*/g," ");
  return s.replace(/\s+/g," ").trim();
}
const GLOSS_TO_ENTRIES={}, LEX_TO_GLOSSES={};
CORPUS.forEach(e=>{
  e.en.forEach(g=>{const c=xCanonEn(g);(GLOSS_TO_ENTRIES[c]=GLOSS_TO_ENTRIES[c]||[]).push(e)});
  e[K].forEach(f=>{const lk=xLexkey(f);const set=(LEX_TO_GLOSSES[lk]=LEX_TO_GLOSSES[lk]||new Set());e.en.forEach(g=>set.add(g))});
});
/* ───────── plural-tolerant meanings ─────────
   "middle classes" and "middle class" are the same meaning: a student who
   writes «la clase media» for either is right. Words whose plural is a
   different meaning (arms, goods, means…) are kept apart. */
const EN_PLURAL_KEEP=new Set("arms goods means news customs glasses manners savings earnings clothes spirits remains looks premises quarters grounds papers works letters times sands waters besides news always perhaps".split(" "));
function glossKey(s){              /* "to increase" (verb) and "increase" (noun) stay apart */
  const verb=/^\s*to\s/i.test(String(s));
  const ws=xCanonEn(s).split(" ");                /* one bare word stays as it is: "shows" (verb) is not "show" (noun) */
  return (verb?"to ":"")+ws.map(w=>ws.length<2||EN_PLURAL_KEEP.has(w)?w:w.replace(/(ss|x|ch|sh|z)es$/,"$1").replace(/([^aeiou])ies$/,"$1y").replace(/([^s])s$/,"$1")).join(" ");
}
const GLOSSKEY_TO_ENTRIES={};
CORPUS.forEach(e=>{ const seen=new Set(); e.en.forEach(g=>{ const c=glossKey(g); if(!c||seen.has(c))return; seen.add(c);
  (GLOSSKEY_TO_ENTRIES[c]=GLOSSKEY_TO_ENTRIES[c]||[]).push(e); }); });
function glossTxt(e){ return e.cues ? e.cues.join(" · ") : e.en.join(" ; "); }
function formsTxt(e){ return e.cues ? e[K][0] : e[K].join(" ; "); }
/* a character card answered with another character's name */
function mixUp(ans, e){
  if(!e.cues) return null; const rf=stripAcc(stripArt(normFr(ans)));
  return CORPUS.find(x=>x.cues && x.id!==e.id && x[K].some(v=>stripAcc(stripArt(normFr(v)))===rf))||null;
}
function sibsOf(gloss, entry){ return (GLOSSKEY_TO_ENTRIES[glossKey(gloss)]||[]).filter(x=>x.id!==entry.id && x[K].join("|")!==entry[K].join("|")); }
/* hints: "la b_________" at level 1, about half of each word at level 2 */
function coachPattern(s, level){
  s=String(s).replace(/\s*\([^)]*\)/g,"").trim();
  const lead=(s.toLowerCase().match(CFG.artRe)||s.toLowerCase().match(/^(to |the |a |an )/)||[""])[0];
  const body=s.slice(lead.length);
  const masked=body.split(" ").map(w=>{
    const n=[...w].filter(c=>/\p{L}/u.test(c)).length, show=level>=2?Math.max(1,Math.ceil(n/2)):1;
    let k=0; return [...w].map(c=>/\p{L}/u.test(c)?(k++<show?c:"_"):c).join("");
  }).join("  ");
  return el("code",{style:"font-size:1.05rem;letter-spacing:.12em;white-space:pre-wrap"},s.slice(0,lead.length)+masked);
}
/* same word family: burgués / burguesía, immigré / immigration */
function sameFamily(a, b){
  if(!a||!b||a===b) return false;
  let i=0; while(i<a.length && i<b.length && a[i]===b[i]) i++;
  return i>=5 || (i>=4 && i>=0.6*Math.min(a.length,b.length));
}
/* ───────── synonym layer (data/synonyms.js, optional) ───────── */
const _SY=(typeof window!=="undefined"&&window.SYNONYMS)?window.SYNONYMS:{tg:[],en:[]};
function synNorm(s){ return stripAcc(stripArt(normFr(s))); }
const SYN_TG_IDX={}, SYN_EN_IDX={};
(_SY.tg||[]).forEach(g=>{
  const words=Array.isArray(g)?g:(g.w||[]);
  const gate=Array.isArray(g)?null:(g.for||[]).map(xCanonEn);
  const rec={words,gate};
  words.forEach(w=>{const k=synNorm(w);(SYN_TG_IDX[k]=SYN_TG_IDX[k]||[]).push(rec)});
});
/* The marker forgives a leading "to" or "the", but the synonym index must not:
   "to shoot" (fusiller) and "the shoot" (le tournage) are different words, and a
   group written for one must never fire on the other. */
function synKeyEn(s){
  const t=String(s).toLowerCase().trim();
  const p=/^to\s/.test(t)?"v|":/^(the|a|an)\s/.test(t)?"n|":"|";
  return p+xCanonEn(s);
}
(_SY.en||[]).forEach(g=>{
  const words=Array.isArray(g)?g:(g.w||[]);
  /* "for" narrows a group to the senses named, so that the TV "channel" does not
     make "station" right for la Manche. */
  const gate=Array.isArray(g)?null:(g.for||[]).map(xCanonEn);
  const rec={words,gate};
  words.forEach(w=>{const k=synKeyEn(w);(SYN_EN_IDX[k]=SYN_EN_IDX[k]||[]).push(rec)});
});
function gateOk(gate, entry){
  if(!gate||!gate.length) return true;
  const gl=entry.en.map(xCanonEn);
  return gate.some(g=>gl.some(x=>x===g||new RegExp("(^|\\s)"+g.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"($|\\s)").test(x)));
}
function synVariants(entry){
  const own=new Set(entry[K].map(synNorm)), out=[];
  entry[K].forEach(v=>{
    (SYN_TG_IDX[synNorm(v)]||[]).forEach(rec=>{
      if(!gateOk(rec.gate,entry))return;
      rec.words.forEach(w=>{ if(!own.has(synNorm(w)) && out.indexOf(w)<0) out.push(w); });
    });
  });
  return out;
}
function synGlosses(entry){
  const own=new Set(entry.en.map(xCanonEn)), out=[];
  entry.en.forEach(g=>{
    (SYN_EN_IDX[synKeyEn(g)]||[]).forEach(rec=>{
      if(!gateOk(rec.gate,entry))return;
      rec.words.forEach(w=>{ if(!own.has(xCanonEn(w)) && out.indexOf(w)<0) out.push(w); });
    });
  });
  return out;
}

/* token-level synonyms from the layer's single-word groups (needs _SY above) */
(function(){
  const add=(a,b)=>{ (SYN_TOK[a]=SYN_TOK[a]||new Set()).add(b); (SYN_TOK[b]=SYN_TOK[b]||new Set()).add(a); };
  ((_SY.en||[]).concat(_SY.tg||[])).forEach(g=>{
    const words=(Array.isArray(g)?g:(g.w||[])).map(w=>String(w)
      .replace(/^(to |the |a |an |el |la |los |las |un |una |le |les |l'|des |du )/,"").trim());
    const single=words.filter(w=>w&&w.indexOf(" ")<0).map(w=>lightStem(stripAcc(w.toLowerCase())));
    for(let i=0;i<single.length;i++)for(let j=i+1;j<single.length;j++)
      if(single[i]!==single[j]) add(single[i],single[j]);
  });
  EN_TOKSYN.forEach(([a,b])=>add(lightStem(a),lightStem(b)));
})();

const ANSWER_FORMS=new Set();
CORPUS.forEach(e=>e[K].forEach(v=>ANSWER_FORMS.add(stripAcc(stripArt(normFr(v))))));

/* ───────── gender layer (data/genero.js, optional) ─────────
   The corpus keeps one form per entry — "el empleado". A student who
   answers "la empleada" is right, so the other form is derived here and
   accepted. The lists are never touched: what widens is only what counts
   as correct, and the answer shown is still the one the teacher wrote.

   Three things keep it honest:
     · article and ending must agree, so "la empleado" still fails on the
       article, exactly as before;
     · a derived form that is a *different word already in the corpus* is
       refused — el puerto/la puerta, el modo/la moda — unless the two
       share an English meaning;
     · anything the rules get wrong can be pinned in the data file. */
const _G = (typeof window!=="undefined" && window.GENERO) ? window.GENERO : null;
const G_PAIR = {}, G_BLOCK = {}, G_PERSON = {};
if(_G){
  (_G.pairs||[]).forEach(p=>{ const m=p[0], f=p[1];
    (G_PAIR[m]=G_PAIR[m]||[]).push(f); (G_PAIR[f]=G_PAIR[f]||[]).push(m); });
  (_G.excepciones||_G.exceptions||[]).forEach(p=>{
    if(typeof p === "string") G_BLOCK[p]=1; else p.forEach(w=>{ G_BLOCK[w]=1; }); });
  (_G.personas||_G.personnes||[]).forEach(w=>{ G_PERSON[w]=1; });
}
/* every answer form in the corpus, with the meanings it carries, so a
   derived form can be checked against words that already exist */
const FORM_SENSE = {};
CORPUS.forEach(e=>e[K].forEach(v=>{
  const k = stripAcc(stripArt(normFr(v)));
  (FORM_SENSE[k] = FORM_SENSE[k] || new Set());
  e.en.forEach(g=>FORM_SENSE[k].add(xCanonEn(g)));
}));

function gOther(w){                       // the other gender of one word
  const out = new Set();
  (G_PAIR[w]||[]).forEach(x=>out.add(x));
  /* a blocked word keeps its hand-written partner, if it has one, but the
     regular rules are not allowed to invent a form for it */
  if(!_G || G_BLOCK[w]) return out;
  if((_G.invariable||[]).some(s=>s && w.endsWith(s) && w.length>s.length)) out.add(w);
  (_G.suffixes||[]).forEach(p=>{
    const m=p[0], f=p[1];
    if(f && w.endsWith(f) && w.length>f.length) out.add(w.slice(0,w.length-f.length)+m);
    if(m && w.endsWith(m) && w.length>m.length) out.add(w.slice(0,w.length-m.length)+f);
    if(!m && f) out.add(w+f);
  });
  return out;
}
function gPlural(x){                       /* re-pluralise after flipping */
  return /[aeiouáéíóú]$/.test(x) ? x+"s" : x+"es";
}
function gWordForms(w){                   /* singular or plural */
  const pl = /(es|s)$/.exec(w);
  if(pl && w.length > pl[0].length + 2){
    /* los trabajadores → las trabajadoras, not “trabajadoraes”: the plural
       ending is rebuilt from the flipped stem, not carried over. */
    const base = w.slice(0, w.length-pl[0].length), out = new Set();
    gOther(base).forEach(x=>{ if(x!==base) out.add(gPlural(x)); });
    gOther(w).forEach(x=>out.add(x));
    return out;
  }
  return gOther(w);
}
function genderForms(v){
  if(!_G) return [];
  const m = v.match(CFG.artRe), art = m ? m[0] : "";
  const bare = v.slice(art.length).trim();
  if(!bare) return [];
  /* Every article of the opposite gender in the same number, not just the
     one paired in the table: from "el empleado" a student may well write
     "una empleada", and in French "l'" hides the gender entirely. */
  const arts = [], cls = art ? artClass(art) : null;
  if(art){
    if(!cls) return [];
    const want = cls[0]==="m" ? "f" : cls[0]==="f" ? "m" : "?";
    Object.keys(ART_CLASS).forEach(a=>{
      const c = ART_CLASS[a];
      if(c[1] !== cls[1]) return;                       // keep the number
      if(want==="?" || c[0]===want || c[0]==="?")
        arts.push(a + (/'$/.test(a) ? "" : " "));
    });
  } else arts.push("");
  if(!arts.length) return [];
  const words = bare.split(" "), stops = _G.stops||[];
  /* An article means the head is a noun, and most nouns have no other
     gender: "el trabajo" must not become "la trabaja". A noun only flips
     if it is a listed person noun. A bare word is an adjective or a
     participle in this corpus, and those flip freely. */
  if(art){
    const h = words[0], sing = h.replace(/(es|s)$/, "");
    let ok = G_PERSON[h] || G_PERSON[sing] || G_PAIR[h] || G_PAIR[sing];
    if(!ok){
      /* the list holds one member of the pair; "la profesora" is reached
         through "profesor", so the flips are checked against it too */
      const alts = new Set();
      gOther(h).forEach(x=>alts.add(x));
      gOther(sing).forEach(x=>alts.add(x));
      alts.forEach(x=>{ if(G_PERSON[x] || G_PAIR[x]) ok = 1; });
    }
    if(!ok) return [];
  }
  const heads = gWordForms(words[0]);
  if(!heads.size) return [];
  const out = [];
  heads.forEach(h=>{
    let rest = "", agreeing = true;
    for(let i=1;i<words.length;i++){
      const w = words[i];
      if(agreeing && stops.indexOf(w)<0){
        const alt = gWordForms(w);
        if(alt.size){ rest += " " + Array.from(alt)[0]; continue; }
      }
      agreeing = false; rest += " " + w;
    }
    arts.forEach(a=>{ const cand = (a+h+rest).trim(); if(cand!==v) out.push(cand); });
  });
  return out;
}
function genderTier(raw, variants, entry){
  const senses = new Set((entry&&entry.en||[]).map(xCanonEn));
  for(let i=0;i<variants.length;i++){
    const v = normFr(variants[i]);
    const alts = genderForms(v);
    for(let j=0;j<alts.length;j++){
      const alt = alts[j];
      if(raw!==alt && stripAcc(raw)!==stripAcc(alt)) continue;
      /* refuse a form that is a different word already in the corpus */
      const known = FORM_SENSE[stripAcc(stripArt(alt))];
      if(known && !Array.from(known).some(g=>senses.has(g))) continue;
      return {q:5, msg:T.genderTier(variants[i]), cls:"good"};
    }
  }
  return null;
}

/* An article carries two things a vocabulary test cares about: gender and
   number. It also carries definiteness, which it does not. "le chanteur" and
   "un chanteur" are the same word correctly recalled; so are "un employe" and
   "l'employe", where the elided article hides the gender altogether. The
   marker used to compare the two articles as strings and fail anything that
   did not match, then blame the gender — which was often right.
   Each article is now read as gender + number. Only a real disagreement is
   marked wrong; "?" means the article does not say, and agrees with either. */
var ART_CLASS = {"el":"ms","la":"fs","los":"mp","las":"fp","un":"ms","una":"fs","unos":"mp","unas":"fp","lo":"ns"};
function artClass(a){ return ART_CLASS[String(a).trim()] || null; }
function artCompatible(a, b){
  var x = artClass(a), y = artClass(b);
  if(!x || !y) return false;                 // an article we do not know: keep the old verdict
  if(x[1] !== y[1]) return false;            // singular against plural is a real mistake
  return x[0] === y[0] || x[0] === "?" || y[0] === "?";
}
/* ───────── singular ⇄ plural ─────────
   «las clases medias» for «la clase media», «les classes moyennes» for
   «la classe moyenne»: the other number of a noun phrase is accepted and
   named. Only the words before the first preposition change (la tasa de
   paro → las tasas de paro); verbs and phrases without a noun are left alone. */
const NUM_ES={art:{"el":"los","la":"las","un":"unos","una":"unas","los":"el","las":"la","unos":"un","unas":"una"},
  stop:new Set("de del a al en con por para sin sobre entre hacia contra que y o e u como".split(" "))};
const NUM_FR={art:{"le":"les","la":"les","l'":"les ","un":"des","une":"des","les":"le|la|l'","des":"un|une"},
  stop:new Set("de du des d' à au aux en pour par avec sans sur entre contre que et ou comme".split(" "))};
function numPluralWord(w){
  if(CFG.key==="es"){
    if(/[sx]$/.test(w)) return [w];
    if(/z$/.test(w)) return [w.slice(0,-1)+"ces"];
    if(/[aeiouáéó]$/.test(w)) return [w+"s"];
    if(/[íú]$/.test(w)) return [w+"es",w+"s"];
    return [stripAcc(w)+"es", w+"es"];
  }
  if(/[sxz]$/.test(w)) return [w];
  if(/al$/.test(w)) return [w.slice(0,-2)+"aux", w+"s"];
  if(/(eau|eu)$/.test(w)) return [w+"x"];
  return [w+"s"];
}
function numSingularWord(w){
  const out=new Set();
  if(CFG.key==="es"){
    if(/ces$/.test(w)) out.add(w.slice(0,-3)+"z");
    if(/[^aeiouáéíóú]es$/.test(w)) out.add(w.slice(0,-2));
    if(/s$/.test(w)) out.add(w.slice(0,-1));
  } else {
    if(/aux$/.test(w)) out.add(w.slice(0,-3)+"al");
    if(/(eau|eu)x$/.test(w)) out.add(w.slice(0,-1));
    if(/s$/.test(w)) out.add(w.slice(0,-1));
  }
  out.add(w); return [...out];
}
function numberForms(form){
  const N=CFG.key==="es"?NUM_ES:NUM_FR;
  let f=normFr(form); if(!f) return [];
  let art="", body=f;
  const m=f.match(/^(el|la|los|las|un|una|unos|unas|le|les|des|l')\s?/);
  if(m){ art=m[1]; body=f.slice(m[0].length); }
  const words=body.split(" "); let stopAt=words.findIndex((w,i)=>i>0 && N.stop.has(w));
  if(stopAt<0) stopAt=words.length;
  const head=words.slice(0,stopAt), tail=words.slice(stopAt);
  if(!art && /(ar|er|ir|re|se)$/.test(head[0]||"") && head.length<=2) return [];   // a verb, not a noun phrase
  const plural = art ? /^(los|las|unos|unas|les|des)$/.test(art) : head.every(w=>/s$/.test(w));
  let variants=[[]];
  head.forEach(w=>{ const opts=plural?numSingularWord(w):numPluralWord(w);
    const nv=[]; variants.forEach(v=>opts.forEach(o=>nv.push(v.concat(o)))); variants=nv.slice(0,16); });
  const arts = art ? String(N.art[art]||"").split("|") : [""];
  const out=new Set();
  arts.forEach(a=>variants.forEach(v=>{
    const s=(a?(a.endsWith("'")?a:a+" "):"")+v.concat(tail).join(" ");
    out.add(s.replace(/\s+/g," ").trim());
  }));
  out.delete(f); return [...out];
}
/* plurals that are words in their own right: «los padres» (parents) is not «el padre» */
const NUM_LEXICAL=new Set(("padres abuelos hermanos hijos nietos tios primos suegros reyes celos deberes gafas esposas vacaciones "
  +"parents grands-parents gens moeurs mœurs fiancailles fiançailles vacances frais environs toilettes lunettes arrhes").split(" "));
function numberTier(raw, variants, entry){
  for(const v of variants){
    let c=numberForms(v); if(!c.length) continue;
    const toSing=/^(los|las|unos|unas|les|des) /.test(normFr(v));
    if(toSing){
      const heads=stripAcc(stripArt(normFr(v))).split(" ");
      if(heads.some(w=>NUM_LEXICAL.has(w))) continue;
      /* the singular must not be another word in the lists with a different meaning */
      c=c.filter(x=>{ const k=stripAcc(stripArt(normFr(x))); const sense=FORM_SENSE[k];
        return !sense || (entry && entry.en.some(g=>sense.has(xCanonEn(g)))); });
      if(!c.length) continue;
    }
    const hit=frTiers(raw, c, false);
    if(hit && hit.q>=3) return {q:4, msg:T.numberTier(v), cls:"good"};
  }
  return null;
}
/* ───────── answer checking ───────── */
function frTiers(raw, variants, allowFuzzy){
  const vars=variants.map(normFr);
  if(vars.includes(raw)) return {q:5,msg:T.exact,cls:"good"};
  if(vars.map(stripAcc).includes(stripAcc(raw))) return {q:4,msg:T.accentTier,cls:"good"};
  const rawHasArt = raw!==stripArt(raw);
  if(vars.map(v=>stripArt(v)).includes(stripArt(raw))||vars.map(v=>stripAcc(stripArt(v))).includes(stripAcc(stripArt(raw)))){
    const target=variants.map(normFr).find(v=>stripAcc(stripArt(v))===stripAcc(stripArt(raw)));
    const varHasArt = target && target!==stripArt(target);
    if(rawHasArt && varHasArt){
      const ra=raw.match(CFG.artRe)[0], va=target.match(CFG.artRe)[0];
      if(ra!==va){
        if(artCompatible(ra,va)) return {q:5,msg:T.artSwap(target),cls:"good"};
        return {q:1,msg:T.artWrong,cls:"bad"};
      }
    }
    if(rawHasArt && !varHasArt) return {q:5,msg:T.exact,cls:"good"};
    return {q:3,msg:T.artTier,cls:"good"};
  }
  /* a doubled letter in the wrong place ("occurir") is a spelling slip, in words of six letters or more */
  const undouble=x=>x.replace(/([a-z])\1/g,"$1"), slip=(x,y)=>x.length>=6 && y.length>=6 && undouble(x)===undouble(y);
  if(allowFuzzy && vars.some(v=>nearMiss(stripAcc(stripArt(v)),stripAcc(stripArt(raw))) || slip(stripAcc(stripArt(v)),stripAcc(stripArt(raw)))))
    return {q:3,msg:T.typoTier,cls:"good"};
  return null;
}
function checkFr(ans, entry, promptedGloss){
  const raw=normFr(ans); if(!raw)return null;
  const rawForm=stripAcc(stripArt(raw));
  const own=frTiers(raw, entry[K], false);
  /* a common-gender noun (el/la periodista) reaches the article check
     first and is failed on the article; the gender tier outranks that. */
  const gen=genderTier(raw, entry[K], entry);
  if(gen && (!own || own.q<4)) return gen;
  if(own) return own;
  const sibs=sibsOf(promptedGloss||entry.en[0], entry);
  let badHit=null;
  for(const s of sibs){
    const hit=frTiers(raw, s[K], false);
    if(hit && hit.q>=3) return {...hit, alt:s};
    if(hit && !badHit) badHit={...hit, alt:s};      /* wrong article for this word: another may still fit */
    const gsib=genderTier(raw, s[K], s);
    if(gsib) return {...gsib, alt:s};
  }
  // curated synonym layer: any interchangeable form for this entry's sense
  const syn=synVariants(entry);
  for(const w of syn){
    const hit=frTiers(raw, [w], false);
    if(hit && hit.q>=3) return {...hit, altTxt:w};
    if(hit && !badHit) badHit={...hit, altTxt:w};
  }
  if(badHit) return badHit;
  // the other number of the list's own form, then of a sibling's
  const nOwn=numberTier(raw, entry[K], entry);
  if(nOwn) return nOwn;
  for(const s of sibs){ const h=numberTier(raw, s[K], s); if(h) return {...h, alt:s}; }
  const inPool=[entry].concat(sibs).some(x=>x[K].some(v=>stripAcc(stripArt(normFr(v)))===rawForm))
    || syn.some(w=>stripAcc(stripArt(normFr(w)))===rawForm);
  const allowFuzzy=inPool || !ANSWER_FORMS.has(rawForm);
  if(allowFuzzy){
    const own2=frTiers(raw, entry[K], true);
    if(own2) return own2;
    for(const s of sibs){
      const hit=frTiers(raw, s[K], true);
      if(hit) return {...hit, alt:s};
    }
    for(const w of syn){
      const hit=frTiers(raw, [w], true);
      if(hit) return {...hit, altTxt:w};
    }
  }
  if(isPhrase(entry)){                       // quotation recalled with different wording
    let best={r:0,p:0,n:0};
    entry[K].concat(syn).forEach(v=>{ const t=tgToks(v); const s=overlap(tgToks(ans),t);
      if(s.r>best.r||(s.r===best.r&&s.p>best.p)) best={...s,n:t.length}; });
    const bar=phraseBars(best.n);
    if(best.r>=bar.part && best.p>=0.25) return {q:3,msg:T.phraseNear,cls:"good"};
  }
  return {q:1,msg:T.wrong,cls:"bad"};
}
function checkEn(ans, entry){
  const raw=normEn(ans); if(!raw)return null;
  const pool=new Set(entry.en);
  entry[K].forEach(f=>{const s=LEX_TO_GLOSSES[xLexkey(f)]; if(s)s.forEach(g=>pool.add(g))});
  synGlosses(entry).forEach(g=>pool.add(g));
  const vars=[...pool].map(normEn);
  if(vars.includes(raw)||vars.map(stripEnLead).includes(stripEnLead(raw)))
    return {q:5,msg:T.exact,cls:"good"};
  if(vars.some(v=>nearMiss(stripEnLead(v),stripEnLead(raw))))
    return {q:4,msg:T.enTypo,cls:"good"};
  /* Same word, another form: unify / unifies / unified / unifying. Only real
     inflections count — "manage" still does not accept "manager". */
  if(vars.some(v=>sameEnWord(stripEnLead(v), stripEnLead(raw))))
    return {q:5,msg:T.exact,cls:"good"};
  /* A gloss of three content words or more is a small paraphrase problem, not a
     spelling one, so it is marked on meaning like a phrase. */
  if(!isPhrase(entry)){
    let best={r:0,p:0,n:0};
    [...pool].forEach(g=>{ const t=enToks(g);
      if(t.length<3) return;
      const sc=overlap(enToks(ans), t);
      if(sc.r>best.r||(sc.r===best.r&&sc.p>best.p)) best={...sc,n:t.length}; });
    if(best.n>=3){
      const bar=phraseBars(best.n);
      if(best.r>=bar.full && best.p>=0.4)  return {q:5,msg:T.exact,cls:"good"};
      if(best.r>=bar.part && best.p>=0.25) return {q:3,msg:T.senseTier,cls:"good"};
    }
  }
  if(isPhrase(entry)){                       // meaning-level marking for quotations/expressions
    let best={r:0,p:0,n:0};
    [...pool].forEach(g=>{ const t=enToks(g); const s=overlap(enToks(ans),t);
      if(s.r>best.r||(s.r===best.r&&s.p>best.p)) best={...s,n:t.length}; });
    const bar=phraseBars(best.n);
    if(best.r>=bar.full && best.p>=0.4)  return {q:5,msg:T.exact,cls:"good"};
    if(best.r>=bar.part && best.p>=0.25) return {q:3,msg:T.senseTier,cls:"good"};
  }
  return {q:1,msg:T.wrong,cls:"bad"};
}

/* ───────── TTS ───────── */
const ttsOK="speechSynthesis" in window;
let _voice=null;
/* Voice quality varies enormously between the voices installed on a device.
   Rank them instead of taking whichever the browser lists first. */
function voiceScore(v){
  const n=(v.name||""), ln=n.toLowerCase(), lang=(v.lang||"").replace("_","-");
  let s=0;
  if(lang===CFG.ttsLang) s+=40; else if(lang.toLowerCase().startsWith(CFG.ttsLang.split("-")[0])) s+=15;
  // modern neural engines
  if(/natural|neural|premium|enhanced|siri|wavenet|studio/.test(ln)) s+=45;
  if(/google/.test(ln)) s+=30;             // Chrome's server voices — clearly better than local ones
  if(v.localService===false) s+=20;        // network voices are generally the good ones
  if(/online/.test(ln)) s+=10;
  // known-decent named system voices
  if(/thomas|am(é|e)lie|audrey|marie|denise|henri|c(é|e)line|mónica|monica|paulina|jorge|helena|elvira|sabina|lucia|alvaro/.test(ln)) s+=12;
  // known-poor engines
  if(/espeak|compact|festival|pico|robot/.test(ln)) s-=60;
  if(/eloquence/.test(ln)) s-=30;
  return s;
}
function voiceList(){
  if(!ttsOK)return [];
  const base=CFG.ttsLang.split("-")[0].toLowerCase();
  return (speechSynthesis.getVoices()||[])
    .filter(v=>v.lang&&v.lang.toLowerCase().replace("_","-").startsWith(base))
    .sort((a,b)=>voiceScore(b)-voiceScore(a));
}
function pickVoice(){
  const vs=voiceList();
  if(!vs.length)return null;
  if(S.voice){ const saved=vs.find(v=>v.name===S.voice); if(saved)return saved; }
  return vs[0];
}
if(ttsOK&&speechSynthesis.addEventListener) speechSynthesis.addEventListener("voiceschanged",()=>{_voice=pickVoice()});
/* iOS/Safari require a user gesture before any speech is allowed */
let _unlocked=false;
function unlockTts(){
  if(_unlocked||!ttsOK)return;
  _unlocked=true;
  try{const u=new SpeechSynthesisUtterance(" ");u.volume=0;speechSynthesis.speak(u)}catch(e){}
}
document.addEventListener("pointerdown",unlockTts,{once:true});
document.addEventListener("keydown",unlockTts,{once:true});
function speak(txt){
  if(!ttsOK)return;
  unlockTts();
  const u=new SpeechSynthesisUtterance(String(txt).replace(/\s*\([^)]*\)/g,"").replace(/;.*/,"").trim());
  _voice=_voice||pickVoice();
  if(_voice)u.voice=_voice;
  u.lang=CFG.ttsLang; u.rate=(S.rate||0.88); u.pitch=1;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
function autoSpeak(txt){ if(S.audio!==false) speak(txt); }
function audioToggle(){
  if(!ttsOK)return null;
  const b=el("button",{class:"btn small ghost",type:"button",title:T.audioTitle});
  const paint=()=>{ b.textContent=(S.audio===false?"🔇 ":"🔊 ")+T.audioLabel; };
  b.addEventListener("click",()=>{ S.audio=!(S.audio!==false); save(); paint(); if(S.audio!==false)speak(T.audioTest); });
  paint(); return b;
}
function voicePicker(){
  if(!ttsOK)return null;
  const vs=voiceList();
  if(vs.length<2)return null;                       // nothing to choose between
  const wrap=el("div",{style:"margin-top:10px"});
  const sel=el("select",{class:"typed",style:"margin-top:6px;font-size:.95rem",
    onchange:e=>{ S.voice=e.target.value; save(); _voice=pickVoice(); speak(T.audioTest); }});
  vs.forEach((v,i)=>{
    const o=el("option",{value:v.name}, v.name+(i===0?" ★":""));
    if((S.voice||vs[0].name)===v.name) o.setAttribute("selected","");
    sel.append(o);
  });
  wrap.append(el("label",{style:"font-weight:600;font-size:.9rem"},T.voiceLabel), sel,
    el("div",{style:"font-size:.8rem;color:var(--muted);margin-top:4px"},T.voiceHint));
  return wrap;
}
function speakBtn(txt,small){
  if(!ttsOK)return null;
  return el("button",{class:"speak"+(small?" small":""),type:"button",title:"🔊","aria-label":"🔊",
    onclick:ev=>{ev.stopPropagation();speak(txt)}},"🔊");
}

/* ───────── accent pad ───────── */
let padTarget=null;
const pad=(function(){
  const p=el("div",{class:"accent-pad hidden",role:"toolbar","aria-label":T.padLabel});
  CFG.accents.forEach(ch=>{
    const b=el("button",{type:"button",tabindex:"-1"},ch);
    b.addEventListener("mousedown",ev=>ev.preventDefault());
    b.addEventListener("click",()=>{
      if(!padTarget)return;
      const st=padTarget.selectionStart??padTarget.value.length, en=padTarget.selectionEnd??padTarget.value.length;
      padTarget.setRangeText(ch,st,en,"end");
      padTarget.dispatchEvent(new Event("input",{bubbles:true}));
      padTarget.focus();
    });
    p.append(b);
  });
  document.body.append(p);
  return p;
})();
function showPad(i){ padTarget=i; pad.classList.remove("hidden"); document.body.classList.add("pad-on"); }
function hidePad(){ padTarget=null; pad.classList.add("hidden"); document.body.classList.remove("pad-on"); }


/* ═══════════════════════════════════════════════════════════════════
   THE REPORT TO THE TEACHER
   The code was only ever sent when a student remembered to go and look
   for it in Progreso, which is to say rarely. It now offers itself at
   the end of every activity, and the strip under the header keeps the
   state in view. Nothing is ever withheld and nothing is compulsory:
   the student presses the button, or does not.
   ═══════════════════════════════════════════════════════════════════ */
function sentState(){ return S.sent && S.sent.t ? S.sent : null; }
function unsentCount(){
  const done = S.sessions.length;
  const at = sentState() ? (S.sent.s || 0) : 0;
  return Math.max(0, done - at);
}
function agoText(ms){
  const d = Date.now() - ms;
  if(d < 90000) return T.agoNow;
  if(d < 3600000) return T.agoMin(Math.round(d/60000));
  if(d < DAY) return T.agoHour(Math.round(d/3600000));
  return T.agoDay(Math.round(d/DAY));
}
/* what the code is about to say, in words, so the student knows what travels */
function sendSummary(){
  const ids = CORPUS.map(e=>e.id);
  const seen = ids.filter(isSeen).length, mast = ids.filter(isMastered).length;
  let a=0,c=0;
  ids.forEach(id=>["f","r"].forEach(d=>{ const r=recOf(id,d); if(r){ a+=r.seen; c+=r.ok; } }));
  return {seen:seen, mast:mast, acc:pct(c,a)};
}
function markSent(){
  S.sent = {t:Date.now(), s:S.sessions.length, x:S.exams.length};
  save();
  renderSendBar();
}
/* One route out, used by the strip, the end-of-activity panel and Progreso,
   so all three behave the same and all three record the send. */
async function sendNow(extra){
  const code = buildExportCode();
  const tail = extra || "";
  if(!CFG.FORMS_URL){
    try{ await navigator.clipboard.writeText(code); }catch(e){}
    markSent();
    return "copied";
  }
  if(CFG.FORMS_FIELD_NAME && CFG.FORMS_FIELD_CODE){
    window.open(CFG.FORMS_URL
      + "&" + CFG.FORMS_FIELD_NAME + "=" + encodeURIComponent((S.name||"").trim() || T.noName)
      + "&" + CFG.FORMS_FIELD_CODE + "=" + encodeURIComponent(code) + tail, "_blank", "noopener");
    markSent();
    return "prefilled";
  }
  /* the form's field ids are not configured: copy, then open the empty form */
  try{ await navigator.clipboard.writeText(code); }
  catch(e){
    const ta = el("textarea", {}, code);
    document.body.append(ta); ta.select();
    try{ document.execCommand("copy"); }catch(e2){}
    ta.remove();
  }
  alert(T.formsPasteHint);
  /* Half a configuration is still worth using: fill in whatever field id is
     known, and leave the clipboard for the box that is not. */
  let u = CFG.FORMS_URL + tail;
  if(CFG.FORMS_FIELD_NAME)
    u += "&" + CFG.FORMS_FIELD_NAME + "=" + encodeURIComponent((S.name||"").trim() || T.noName);
  if(CFG.FORMS_FIELD_CODE)
    u += "&" + CFG.FORMS_FIELD_CODE + "=" + encodeURIComponent(code);
  window.open(u, "_blank", "noopener");
  markSent();
  return "paste";
}

function renderSendBar(){
  renderTaskBar();
  const bar = $("#sendbar");
  if(!bar) return;
  const nothingYet = !S.sessions.length && !S.exams.length;
  if(nothingYet){ bar.className = "sendbar hidden"; bar.innerHTML = ""; return; }

  const st = sentState(), n = unsentCount();
  let cls = "sendbar", txt;
  if(!st){ cls += " waiting"; txt = T.barNever + (n ? " " + T.barUnsent(n) : ""); }
  else if(n){ cls += " waiting"; txt = T.barWaiting(n, agoText(st.t)); }
  else { cls += " clear"; txt = T.barClear(agoText(st.t)); }

  bar.className = cls;
  bar.innerHTML = "";
  const inner = el("div", {class:"sendbar-inner"},
    el("span", {class:"dot"}),
    el("span", {class:"txt"}, txt));
  if(!st || n){
    const b = el("button", {class:"btn primary", onclick:async()=>{
      b.disabled = true; b.textContent = T.barSending;
      await sendNow();
    }}, T.barSend);
    inner.append(b);
  }
  bar.append(inner);
}

/* The panel at the end of an activity. It is the whole point of the change:
   the moment a student has just finished something is the only moment they
   are certain to be looking at the screen. */
function sendPanel(){
  const s = sendSummary();
  const card = el("div", {class:"card send-card"},
    el("h3", null, T.sendPanelTitle),
    el("p", {class:"send-what"}, T.sendPanelWhat(s.seen, s.mast, s.acc)));

  if(!(S.name||"").trim()){
    const inp = el("input", {class:"typed send-name", value:"", placeholder:T.namePh,
      oninput:e=>{ S.name = e.target.value.trim(); save(); }});
    card.append(el("p", {class:"send-what", style:"margin-top:8px"}, T.sendNameHint), inp);
  }

  const how = (CFG.FORMS_FIELD_NAME && CFG.FORMS_FIELD_CODE) ? T.sendPanelHow : T.sendPanelHowPaste;
  const note = el("p", {class:"send-what", style:"margin-top:10px"}, how);
  const b = el("button", {class:"btn primary", onclick:async()=>{
    b.disabled = true; b.textContent = T.barSending;
    await sendNow();
    b.textContent = T.sendPanelDone;
    note.textContent = T.sendPanelThanks;
  }}, T.sendPanelGo);
  card.append(el("div", {class:"btn-row"}, b), note,
              el("p", {class:"send-what", style:"margin-top:6px"}, T.sendPanelLater));
  return card;
}

/* ───────── router ───────── */
const VIEWS=["accueil","revision","examen","suivi"];
function go(v){
  hidePad();
  VIEWS.forEach(x=>{
    $("#view-"+x).classList.toggle("hidden",x!==v);
    $("#tab-"+x).setAttribute("aria-selected",x===v?"true":"false");
  });
  if(v==="accueil")renderAccueil();
  if(v==="revision")renderRevisionConfig();
  if(v==="examen")renderExamConfig();
  if(v==="suivi")renderSuivi();
  renderSendBar();
  window.scrollTo(0,0);
}
VIEWS.forEach(v=>$("#tab-"+v).addEventListener("click",()=>go(v)));

function kpi(n,l){return el("div",{class:"kpi"},el("div",{class:"n"},String(n)),el("div",{class:"l"},l))}
function pills(items,current,on){
  const w=el("div",{class:"pill-select"});
  items.forEach(([val,label,dis])=>{
    const b=el("button",{class:val===current?"on":"",...(dis?{disabled:"",title:T.dictNoTts}:{}),
      onclick:()=>{on(val);[...w.children].forEach(c=>c.classList.remove("on"));b.classList.add("on")}},label);
    w.append(b);
  });
  return w;
}

/* ───────── assignment ───────── */
/* A task can also arrive inside the link the teacher posts — ?task=… — built
   on the dashboard with no file to edit. It is kept on this device and shown
   from then on; a newer one replaces it; ?task=none removes it. When both a
   linked task and assignments.js exist, the more recent one wins. */
const TASK_KEY=CFG.ls+":task";
function decodeTask(str){
  try{
    let b=String(str||"").replace(/-/g,"+").replace(/_/g,"/");
    while(b.length%4) b+="=";
    const o=JSON.parse(decodeURIComponent(escape(atob(b))));
    return (o&&typeof o==="object")?o:null;
  }catch(e){ return null; }
}
const CLASSES=["Y12","Y13"];
/* The class is the teaching group as the register writes it — 12Veil, 13Duque.
   Its leading number is the year, so a group still lights the right year
   button, and an older "Y12" code keeps working unchanged. */
function yearOf(c){ const m = /^Y?(\d{1,2})/.exec(String(c||"").trim()); return m ? "Y"+m[1] : ""; }

function taskStore(){
  try{ let o=JSON.parse(localStorage.getItem(TASK_KEY)||"{}"); if(o&&o.label) o={all:o}; return o||{}; }catch(e){ return {}; }
}
function saveTaskStore(o){ try{ localStorage.setItem(TASK_KEY,JSON.stringify(o)); }catch(e){} }
(function(){
  const m=/[?&]task=([^&#]+)/.exec(location.search||"");
  if(!m) return;
  const v=decodeURIComponent(m[1]);
  try{
    if(/^(none|clear|off)$/i.test(v)) localStorage.removeItem(TASK_KEY);
    else { const o=decodeTask(v); if(o&&o.label){ o.t=o.t||Date.now();
      const st=taskStore(); st[o.cls||"all"]=o; saveTaskStore(st);
      if(o.cls&&!S.cls){ S.cls=o.cls; save(); } } }
  }catch(e){}
  /* keep any ?l= deep link the same address may carry */
  try{
    const rest=(location.search||"").replace(/[?&]task=[^&#]*/,"").replace(/^&/,"?");
    history.replaceState(null,"",location.pathname+(rest.length>1?rest:"")+location.hash);
  }catch(e){}
})();
function fileTaskFor(cls){
  const a=window.ASSIGNMENT; if(!a) return null;
  if(a.label) return (!a.cls||!cls||a.cls===cls)?a:null;
  return (cls&&a[cls]&&a[cls].label)?a[cls]:null;
}
function fileHasClasses(){ const a=window.ASSIGNMENT; return !!(a&&!a.label&&CLASSES.some(c=>a[c]&&a[c].label)); }
function needsClass(){
  if(S.cls) return false;
  const st=taskStore();
  return fileHasClasses()||CLASSES.some(c=>st[c]&&st[c].label);
}
function setClass(c){ S.cls=c||""; save(); renderAccueil(); renderSendBar(); }
function classButtons(){
  return el("div",{class:"btn-row",style:"margin-top:6px"},
    ...CLASSES.map(c=>el("button",{class:"btn small"+(yearOf(S.cls)===c?" primary":" ghost"),onclick:()=>setClass(yearOf(S.cls)===c?"":c)},c)),
    ...(S.cls && CLASSES.indexOf(S.cls)<0
        ? [el("span",{style:"align-self:center;margin-left:8px;color:var(--ink-soft);font-size:.85rem"},S.cls)] : []));
}
function currentTask(){
  const st=taskStore();
  const linked=(S.cls&&st[S.cls])||st.all||null;
  const file=fileTaskFor(S.cls);
  if(linked&&linked.label){
    if(!file) return linked;
    const ft=Date.parse(file.since||"2000-01-01")||0;
    return (linked.t||0)>=ft?linked:file;
  }
  return file;
}
function assignment(){
  const a=currentTask();
  if(!a||!a.label||!Array.isArray(a.lessons)||!a.lessons.length) return null;
  const since=Date.parse(a.since||"2000-01-01");
  /* a list is done once every word has been written at least once (English → target
     language) since the task was set, and 70 % of its words have been written correctly
     at some point since then; reading alone never completes it */
  const done=a.lessons.map(lid=>listDone(lid,since));
  const due=a.due ? new Date(a.due+"T23:59:59") : null;
  return {...a, since, done, due:(due&&!isNaN(due))?due:null,
          nDone:done.filter(Boolean).length, all:done.every(Boolean)};
}
function dueText(a){
  if(!a.due) return "";
  const d=a.due.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"});
  return Date.now()>a.due.getTime() && !a.all ? T.taskWasDue(d) : T.taskFor(d);
}
/* The task strip: under the send strip, on every tab, so what is set is never
   more than a glance away. Blue while there is something to do, green once
   the whole task is done, absent when no task is set. */
function renderTaskBar(){
  const bar=$("#taskbar"); if(!bar) return;
  const a=assignment();
  /* tell the sequence strip (bba-sequence.js) which lists are done */
  if(a&&window.BBA_SEQ) a.lessons.forEach((lid,i)=>window.BBA_SEQ.mark("lex",lid,a.done[i]));
  if(!a&&needsClass()){
    bar.className="sendbar task"; bar.innerHTML="";
    const inner=el("div",{class:"sendbar-inner"},el("span",{class:"dot"}),el("span",{class:"txt"},T.clsAsk));
    CLASSES.forEach(c=>inner.append(el("button",{class:"btn primary",onclick:()=>setClass(c)},c)));
    bar.append(inner); return;
  }
  if(!a){ bar.className="sendbar hidden"; bar.innerHTML=""; return; }
  bar.className="sendbar task"+(a.all?" clear":"");
  bar.innerHTML="";
  const txt=a.all ? T.taskAllDone+" — "+a.label
                  : T.taskStrip(a.label)+" · "+T.taskCount(a.nDone,a.lessons.length)+(a.due?" · "+dueText(a):"");
  const inner=el("div",{class:"sendbar-inner"},el("span",{class:"dot"}),el("span",{class:"txt"},txt));
  if(!a.all) inner.append(el("button",{class:"btn primary",onclick:()=>{go("accueil");
    const c=$("#taskCard"); if(c&&c.scrollIntoView) try{c.scrollIntoView({block:"start"});}catch(e){} }},T.taskGo));
  bar.append(inner);
}

/* ═════════ ACCUEIL ═════════ */
let openUnit=null;
function renderAccueil(){
  hidePad();          /* leaving a session by "Quitter" must not leave the keypad behind */
  const v=$("#view-accueil"); v.innerHTML="";
  const dueN=CORPUS.reduce((n,e)=>n+dueDirs(e.id).length,0);
  const lee=leeches();
  const a=assignment();
  v.append(
    el("h2",null,T.homeTitle),
    el("p",{class:"lede"},T.homeLede));
  if(!a&&needsClass()){
    v.append(el("div",{class:"card",id:"taskCard",style:"margin-top:14px;border:2px dashed var(--bleu)"},
      el("h3",null,T.taskTitle),
      el("p",{class:"lede",style:"margin:2px 0 6px;font-size:.9rem"},T.clsAsk),
      el("div",{class:"btn-row"},...CLASSES.map(c=>el("button",{class:"btn primary",onclick:()=>setClass(c)},c)))));
  }
  if(a){
    const card=el("div",{class:"card",id:"taskCard",style:"margin-top:14px;border-color:var(--bleu);border-width:2px"},
      el("h3",null,T.taskTitle+" — "+a.label+(S.cls?" · "+S.cls:"")),
      el("p",{class:"lede",style:"margin:2px 0 6px;font-size:.9rem"},
        T.taskCount(a.nDone,a.lessons.length)+(a.due?" · "+dueText(a):"")));
    a.lessons.forEach((lid,i)=>{
      const [uid]=lid.split(".");
      const L=UNITS[uid]&&UNITS[uid].lessons[lid];
      if(!L)return;
      card.append(el("div",{style:"display:flex;gap:10px;align-items:center;padding:4px 0"},
        el("span",{style:"flex:1"},T.lessonLine(lid.split(".")[1],L.title,L.ids.length)),
        el("span",{class:"session-count",style:a.done[i]?"color:var(--vert)":"color:var(--rouge)"},a.done[i]?T.taskDone:listToGo(lid,a.since)),
        el("button",{class:"btn small primary",onclick:()=>startLesson(uid,lid)},T.practise)));
    });
    /* a two-site task: the rest of it is on the A-Level site, one click away */
    if(Array.isArray(a.items)&&a.items.length&&window.BBA_SEQ&&window.BBA_SEQ.active()){
      const n=a.items.length;
      card.append(el("div",{style:"display:flex;gap:10px;align-items:center;padding:10px 0 2px;margin-top:6px;border-top:1px solid var(--line)"},
        el("span",{style:"flex:1;font-weight:600"},"Then "+n+(n>1?" activities":" activity")+" on the A-Level site"),
        el("button",{class:"btn small",onclick:()=>window.BBA_SEQ.go(a.lessons.length)},window.BBA_SEQ.there)));
    }
    v.append(card);
  }
  if(!a){
    const Lr=S.last&&UNITS[S.last.u]&&UNITS[S.last.u].lessons[S.last.l];
    const uid0=Lr?S.last.u:UNIT_ORDER[0], lid0=Lr?S.last.l:(UNITS[uid0]&&UNITS[uid0].lessonOrder[0]);
    const L0=uid0&&lid0&&UNITS[uid0].lessons[lid0];
    if(L0) v.append(el("div",{class:"card start-card",style:"margin-top:14px;border:2px solid var(--bleu)"},
      el("h3",null,Lr?"Continúa · Continue":"Empieza aquí · Start here"),
      el("p",{class:"lede",style:"margin:2px 0 8px;font-size:.92rem"},(uid0===OWNU?"":uid0+" · "+UNITS[uid0].name+" — ")+T.lessonLine(lid0.split(".")[1],L0.title,L0.ids.length)),
      el("div",{class:"btn-row",style:"margin:0"},el("button",{class:"btn primary",onclick:()=>startLesson(uid0,lid0)},T.practise+" →"))));
  }
  if(dueN) v.append(el("div",{class:"card",style:"margin-top:14px;border-color:var(--rouge)"},
    el("h3",null,T.dueCard(dueN)),
    el("div",{class:"btn-row"},el("button",{class:"btn primary",onclick:()=>go("revision")},T.startReview))));
  if(lee.length) v.append(el("div",{class:"card",style:"margin-top:14px;border-color:#B07B12"},
    el("h3",null,T.leechTitle+" ("+lee.length+")"),
    el("p",{style:"margin:4px 0 0;color:var(--ink-soft);font-size:.9rem"},T.leechCard(lee.length)),
    el("div",{class:"btn-row"},el("button",{class:"btn",onclick:startLeech},T.leechGo))));
  if(window.OWN&&window.OWN.broken) v.append(el("div",{class:"card",style:"margin-top:14px;border-color:var(--rouge)"},
    el("p",{style:"margin:0"},"The list in this link could not be read: part of the link is probably missing. Copy the whole link again, or ask your teacher to resend it.")));
  v.append(el("div",{class:"section-label"},T.unitsLabel));
  UNIT_ORDER.forEach(uid=>{
    const u=UNITS[uid];
    const mast=u.ids.filter(isMastered).length, seen=u.ids.filter(isSeen).length;
    const head=el("button",{class:"unit-tile",style:"width:100%",onclick:()=>{openUnit=openUnit===uid?null:uid;renderAccueil()}},
      el("div",{style:"flex:1"},
        el("div",{class:"u-code"},uid+(openUnit===uid?" ▾":" ▸")),
        el("div",{class:"u-name"},u.name),
        el("div",{class:"u-meta"},T.unitMeta(u.lessonOrder.length,u.ids.length,seen,mast)),
        el("div",{class:"u-bar"},el("i",{style:"width:"+pct(mast,u.ids.length)+"%"}))));
    v.append(head);
    if(openUnit===uid){
      const wrap=el("div",{style:"margin:6px 0 14px 10px;display:grid;gap:6px"});
      u.lessonOrder.forEach(lid=>{
        const L=u.lessons[lid];
        const n=L.ids.length, m=L.ids.filter(isMastered).length, s=L.ids.filter(isSeen).length;
        let a2=0,c2=0; L.ids.forEach(id=>["f","r"].forEach(d=>{const r=recOf(id,d);if(r){a2+=r.seen;c2+=r.ok}}));
        wrap.append(el("div",{class:"card",style:"display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 16px"},
          el("div",{style:"flex:1;min-width:220px"},
            el("div",{style:"font-weight:600"},T.lessonLine(lid.split(".")[1],L.title,n)),
            el("div",{class:"u-meta"},T.lessonMeta(s,m)+(a2?` · ${pct(c2,a2)}${T.accSuffix}`:"")),
            el("div",{class:"u-bar",style:"max-width:220px"},el("i",{style:"width:"+pct(m,n)+"%"}))),
          el("div",{class:"btn-row",style:"margin:0"},
            el("button",{class:"btn small ghost",onclick:()=>renderListe(uid,lid)},T.list),
            el("button",{class:"btn small primary",onclick:()=>startLesson(uid,lid)},T.practise))));
      });
      v.append(wrap);
    }
  });
  if(window.OWN) v.append(el("div",{class:"card",style:"margin-top:18px;display:flex;gap:12px;align-items:center;flex-wrap:wrap"},
    el("div",{style:"flex:1;min-width:220px"},el("b",null,"Your own words"),el("div",{class:"u-meta"},"Drop an Excel table of Spanish and English words, practise it here, and share it as a link.")),
    el("button",{class:"btn",onclick:()=>{location.href="make-list.html"}},"Make your own list")));
  v.append(el("details",{class:"card me-card",style:"margin-top:18px"},
    el("summary",{style:"cursor:pointer;font-weight:600"},"Tu nombre, tu clase, el audio"),
    el("div",{style:"margin-top:10px"},
      el("label",{for:"student-name",style:"font-weight:600;font-size:.9rem"},T.nameLabel),
      el("input",{id:"student-name",class:"typed",style:"margin-top:8px",value:S.name||"",placeholder:T.namePh,
        oninput:e=>{S.name=e.target.value.trim();save()}}),
      el("label",{style:"font-weight:600;font-size:.9rem;display:block;margin-top:14px"},T.clsLabel),
      el("p",{class:"lede",style:"font-size:.82rem;margin:2px 0 0"},T.clsHint),
      classButtons(),
      el("div",{class:"btn-row"},audioToggle()), voicePicker())));
  if(!S.name){ const d=v.querySelector(".me-card"); if(d) d.open=true; }
}

/* — liste (printable) — */
function renderListe(uid,lid){
  const v=$("#view-accueil"); v.innerHTML="";
  const u=UNITS[uid], L=u.lessons[lid];
  v.append(
    el("div",{class:"session-bar no-print"},
      el("button",{class:"btn small ghost",onclick:renderAccueil},T.backUnits),
      el("button",{class:"btn small ghost",style:"margin-left:auto",onclick:()=>window.print()},T.print),
      el("button",{class:"btn small ghost",onclick:()=>listDocx(uid,lid)},"Word"),
      el("button",{class:"btn small primary",onclick:()=>startLesson(uid,lid)},T.practiseThis)),
    el("h2",null,(uid===OWNU?"":`${uid} ${u.name} · `)+T.lessonLine(lid.split(".")[1],L.title,L.ids.length)));
  const tbl=el("table",{class:"stats"},
    el("thead",null,el("tr",null,el("th",null,T.colTarget),el("th",null,T.colEn),el("th",{class:"no-print",style:"width:70px"},T.colStatus))));
  const tb=el("tbody");
  L.ids.forEach(id=>{
    const e=byId[id];
    const st=isMastered(id)?"●":isSeen(id)?"◐":"○";
    const stTitle=isMastered(id)?T.stMast:isSeen(id)?T.stCur:T.stNew;
    tb.append(el("tr",null,
      el("td",null,el("b",null,e[K].join(" ; "))," ",speakBtn(e[K][0],true)),
      el("td",null,glossTxt(e)),
      el("td",{class:"num no-print",title:stTitle,style:"color:"+(isMastered(id)?"var(--vert)":isSeen(id)?"var(--bleu)":"var(--muted)")},st)));
  });
  tbl.append(tb);
  v.append(tbl, el("p",{class:"no-print",style:"font-size:.82rem;color:var(--muted);margin-top:10px"},T.listLegend));
}

/* ═════════ SESSIONS ═════════ */
let sess=null, lessonPrefs={dir:"mixte"}, revLen=20;
/* ═══════════════════════════════════════════════════════════════════
   HOMEWORK MODE — every list set as homework runs the same way, word by word:
     reading (target language → English): until the student recognises the
       word — then that word moves on to writing, later in the same session;
     writing (English → target language): compulsory, and what counts the list
       as done (every word written at least once since the task was set, and 70 %
       of its words written correctly);
     dictation: only if the teacher added it when setting the task.
   The teacher can also switch reading off, for a group that should go straight
   to writing. Nobody is ever stuck: a word missed three times in reading
   moves on to writing anyway. Free practice keeps the choice of direction.
   ═══════════════════════════════════════════════════════════════════ */
const PH = /^es/.test(CFG.ttsLang||"") ? {read:"Leer", write:"Escribir", dict:"Dictado", go:"Empezar", lang:"Spanish"}
                                       : {read:"Lire", write:"Écrire", dict:"Dictée", go:"Commencer", lang:"French"};
const DONE_SHARE = 0.70;
function markWritten(id){ S.wr = S.wr || {}; S.wr[id] = Date.now(); noteFinished(id); }
/* every attempt at writing a word, right or wrong: completion needs each word tried */
function markTried(id){ S.wt = S.wt || {}; S.wt[id] = Date.now(); noteFinished(id); }
function listCounts(lid, since){
  const [uid] = lid.split("."), L = UNITS[uid] && UNITS[uid].lessons[lid];
  if(!L) return null;
  const wr = S.wr || {}, wt = S.wt || {};
  const n = L.ids.length;
  const right = L.ids.filter(id => wr[id] >= since).length;
  const tried = L.ids.filter(id => wt[id] >= since || wr[id] >= since).length;
  return {n, right, tried};
}
/* done = every word written at least once, and 70 % of the words written correctly */
function listDone(lid, since){
  const k = listCounts(lid, since);
  return !k || (k.tried >= k.n && k.right >= Math.ceil(DONE_SHARE * k.n));
}
/* how many more words must be written correctly to reach 70 % (kept for the code) */
function writtenNeed(lid, since){
  const k = listCounts(lid, since);
  return k ? Math.max(0, Math.ceil(DONE_SHARE * k.n) - k.right) : 0;
}
/* what is still missing, in words a student understands */
function listToGo(lid, since){
  const k = listCounts(lid, since); if(!k) return "";
  const untried = k.n - k.tried, need = Math.max(0, Math.ceil(DONE_SHARE * k.n) - k.right);
  const bits = [];
  if(untried) bits.push(untried + " word" + (untried===1?"":"s") + " still to write");
  if(need) bits.push(need + " more to get right");
  return bits.join(" · ");
}
function taskModeFor(lid){
  const a = typeof currentTask === "function" ? currentTask() : null;
  if(!a || !Array.isArray(a.lessons) || a.lessons.indexOf(lid) < 0) return null;
  const m = a.m || {};
  return {read: m.r !== 0, dict: !!m.d && ttsOK};
}
function startTaskLesson(uid, lid, mode){
  go("accueil");
  const v=$("#view-accueil"); v.innerHTML="";
  const L=UNITS[uid].lessons[lid];
  const steps=[mode.read ? [PH.read, "read each word and type the English. Once you know a word, it moves on to writing."] : null,
               [PH.write, "type the "+PH.lang+" for each word. This is what counts: the list is done when you have written every word at least once and got 70 % of them right."],
               mode.dict ? [PH.dict, "listen and type what you hear, once you have written the word."] : null].filter(Boolean);
  v.append(
    el("div",{class:"session-bar"},el("button",{class:"btn small ghost",onclick:renderAccueil},T.back)),
    el("h2",null,T.lessonLine(lid.split(".")[1],L.title,L.ids.length)),
    el("div",{class:"card"},
      ...steps.map((x,i)=>el("p",{style:"margin:4px 0"},el("b",null,(i+1)+" · "+x[0])," — "+x[1])),
      el("div",{class:"btn-row"},
        el("button",{class:"btn primary",onclick:()=>{
          const ids=shuffle(L.ids), first=mode.read?"fren":"enfr";
          sess={queue:ids.map(id=>({id,dir:first})),i:0,ok:0,wrong:[],back:renderAccueil,
                label:T.sessionLabel(uid,lid.split(".")[1]),view:"#view-accueil",lid,silent:false,
                flow:{dict:mode.dict, n:ids.length, tries:{}, written:new Set()}};
          renderQ();
        }},PH.go))));
}
/* after each answer in homework mode: where does this word go next? */
function flowSchedule(id, dir, gap){
  const pos = Math.min(sess.queue.length, sess.i + 1 + gap);
  sess.queue.splice(pos, 0, {id, dir});
}
function flowNext(id, dir, q){
  const F = sess.flow; if(!F) return;
  const k = id + "|" + dir, t = F.tries[k] = (F.tries[k]||0) + 1;
  if(dir === "fren"){
    if(q >= 3 || t >= 3) flowSchedule(id, "enfr", 3);      /* recognised (or tried three times): now write it */
    else flowSchedule(id, "fren", 4);                       /* not yet: it comes back in reading */
  } else if(dir === "enfr"){
    if(q >= 3){ F.written.add(id); if(F.dict) flowSchedule(id, "dict", 3); }
    else if(t < 2) flowSchedule(id, "enfr", 4);             /* one more go at writing it later */
  }
}
/* "my version counts too" turns a wrong answer right: move its retry on a stage */
function flowUpgrade(id, dir){
  const F = sess.flow; if(!F) return;
  for(let j = sess.i + 1; j < sess.queue.length; j++){
    const x = sess.queue[j];
    if(x.id !== id || x.dir !== dir) continue;
    if(dir === "fren") x.dir = "enfr";
    else if(dir === "enfr"){ F.written.add(id); if(F.dict) x.dir = "dict"; else sess.queue.splice(j, 1); }
    return;
  }
  if(dir === "enfr") F.written.add(id);
}
function startLesson(uid,lid){
  S.last={u:uid,l:lid,t:Date.now()}; save();
  const tm=taskModeFor(lid);
  if(tm) return startTaskLesson(uid,lid,tm);
  go("accueil");
  const v=$("#view-accueil"); v.innerHTML="";
  const u=UNITS[uid], L=u.lessons[lid];
  v.append(
    el("div",{class:"session-bar"},el("button",{class:"btn small ghost",onclick:renderAccueil},T.back)),
    el("h2",null,T.lessonLine(lid.split(".")[1],L.title,L.ids.length)),
    el("div",{class:"card"},
      el("h3",null,T.dirLabel),
      pills([["enfr",T.dirEnFr],["fren",T.dirFrEn],["mixte",T.dirMix],["dict",T.dirDict,!ttsOK]],lessonPrefs.dir,d=>lessonPrefs.dir=d),
      el("div",{class:"btn-row"},
        el("button",{class:"btn primary",onclick:()=>{
          const ids=shuffle(L.ids);
          const q=ids.map((id,i)=>({id,dir:lessonPrefs.dir==="mixte"?(i%2?"fren":"enfr"):lessonPrefs.dir}));
          sess={queue:q,i:0,ok:0,wrong:[],back:renderAccueil,label:T.sessionLabel(uid,lid.split(".")[1]),view:"#view-accueil",lid,silent:false};
          renderQ();
        }},T.startLesson))));
}
function startLeech(){
  const q=leeches().slice(0,20).map(l=>({id:l.id,dir:l.dir}));
  if(!q.length)return;
  sess={queue:shuffle(q),i:0,ok:0,wrong:[],back:renderAccueil,label:T.leechLabel,view:"#view-accueil",lid:"leech",silent:false};
  go("accueil"); renderQ();
}
function renderRevisionConfig(){
  const v=$("#view-revision"); v.innerHTML="";
  // production first, then recognition
  const dueF=[],dueR=[];
  CORPUS.forEach(e=>{const d=dueDirs(e.id); if(d.includes("enfr"))dueF.push({id:e.id,dir:"enfr"}); if(d.includes("fren"))dueR.push({id:e.id,dir:"fren"})});
  const due=shuffle(dueF).concat(shuffle(dueR));
  v.append(
    el("h2",null,T.reviewTitle),
    el("p",{class:"lede"},due.length?T.reviewLede(due.length):T.reviewEmpty),
    due.length? el("div",{class:"card"},
      el("h3",null,T.nWords),
      pills([["10","10"],["20","20"],["30","30"],["999",T.all]],"20",n=>revLen=+n),
      el("div",{class:"btn-row"},el("button",{class:"btn primary",onclick:()=>{
        sess={queue:due.slice(0,revLen),i:0,ok:0,wrong:[],back:renderRevisionConfig,label:T.reviewLabel,view:"#view-revision",lid:"rev",silent:false};
        renderQ();
      }},T.start))):document.createComment("sin repaso pendiente"));
}

/* ═════════ EXAM ═════════ */
let examUnits=new Set(), examLen=30;
function renderExamConfig(){
  const v=$("#view-examen"); v.innerHTML="";
  v.append(el("h2",null,T.examTitle), el("p",{class:"lede"},T.examLede),
    el("div",{class:"card"}, el("h3",null,T.examUnits)));
  const grid=el("div",{class:"pill-select",style:"margin-top:4px"});
  UNIT_ORDER.forEach(uid=>{
    const b=el("button",{class:examUnits.has(uid)?"on":"",onclick:()=>{
      examUnits.has(uid)?examUnits.delete(uid):examUnits.add(uid);
      b.classList.toggle("on");
    }},uid);
    grid.append(b);
  });
  const card=v.lastChild;
  card.append(grid,
    el("h3",{style:"margin-top:18px"},T.nWords),
    pills([["20","20"],["30","30"],["50","50"]],String(examLen),n=>examLen=+n),
    el("div",{class:"btn-row"},el("button",{class:"btn primary",onclick:()=>{
      if(!examUnits.size){alert(T.examNeedUnits);return}
      const ids=shuffle([...examUnits].flatMap(u=>UNITS[u]?UNITS[u].ids:[])).slice(0,examLen);
      const q=ids.map((id,i)=>({id,dir:i%2?"fren":"enfr"}));
      sess={queue:q,i:0,ok:0,wrong:[],back:renderExamConfig,label:T.examLabel,view:"#view-examen",lid:"exam",silent:true,answers:[]};
      renderQ();
    }},T.examStart)));
}

/* ═════════ question renderer (shared) ═════════ */
function renderQ(){
  const v=$(sess.view);
  hidePad();
  if(sess.i>=sess.queue.length)return sess.silent?examEnd(v):sessionEnd(v);
  v.innerHTML="";
  const F=sess.flow, cur=sess.queue[sess.i];
  const p=F ? pct(F.written.size, F.n) : pct(sess.i,sess.queue.length);
  v.append(el("div",{class:"session-bar"},
    el("button",{class:"btn small ghost",onclick:sess.back},T.quit),
    el("div",{class:"progress"},el("i",{style:"width:"+p+"%"})),
    F ? el("span",{class:"session-count",style:"font-weight:700"},cur.dir==="fren"?PH.read:cur.dir==="dict"?PH.dict:PH.write) : null,
    F ? el("span",{class:"session-count"},PH.write+" ✓ "+F.written.size) : el("span",{class:"session-count"},`${sess.i+1} / ${sess.queue.length}`),
    sess.silent?null:el("span",{class:"score-pill"},`✓ ${sess.ok}`),
    audioToggle()));
  const {id,dir}=sess.queue[sess.i], e=byId[id];
  const enfr=dir==="enfr", dict=dir==="dict";
  const cueI=e.cues?Math.floor(Math.random()*e.cues.length):0, cue0=e.cues?e.cues[cueI]:"";
  const hasArt=e[K].some(vv=>CFG.artRe.test(vv.toLowerCase()));
  const meta=dict?T.metaDict:enfr?(hasArt?T.metaEnFrArt:T.metaEnFr):T.metaFrEn;
  let promptNode;
  if(dict){
    promptNode=el("div",null,
      el("button",{class:"btn primary",onclick:()=>speak(e[K][0])},T.replay));
    setTimeout(()=>speak(e[K][0]),300);
  } else if(enfr){
    promptNode=el("div",{class:"headword",style:"font-family:var(--font-body);font-weight:600;font-size:1.5rem"},
      e.cues ? ["Who is this? ", el("span",{style:"font-weight:400"},cue0)] : e.en[0]);
  } else {
    promptNode=el("div",{class:"headword"},e[K][0]," ",speakBtn(e[K][0]));
  }
  const others=(dict||enfr)?[]:e[K].slice(1);   // production shows ONE gloss to translate; full set revealed in feedback
  const card=el("div",{class:"entry"},
    el("div",{class:"entry-meta"},`${sess.label} · ${meta}`),
    promptNode,
    others.length&&!sess.silent? el("div",{class:"gramm"},T.alsoPrompt+others.join(" ; ")):null);
  const targetLang = enfr||dict;
  const inp=el("input",{class:"typed",type:"text",autocapitalize:"off",autocomplete:"off",spellcheck:"false",
    placeholder:targetLang?T.phTarget:T.phEn});
  const row=el("div",{class:"btn-row"});
  const check=el("button",{class:"btn primary"},sess.silent?T.next:T.check);
  /* ── coaching ──────────────────────────────────────────────────────────
     A wrong answer earns a question and a hint, not the answer: up to two
     more tries, with "show me" always available (nothing is gated).
     A valid alternative word (la clase media for "middle class(es)") is
     credited at once, then the student is asked for the list's own word.
     Grading: right first time = as before; right after one hint = 3 (passes,
     comes back sooner); right after two hints = 2 (comes back in the lesson). */
  let done=false, tries=0, askSib=null, lastRes=null;
  const coachBox=el("div");
  const reveal=el("button",{class:"btn ghost",style:"display:none"},T.coachShow);
  reveal.addEventListener("click",()=>{ if(done)return; if(askSib) finish(askSib,4); else finish(lastRes||{q:1,msg:T.wrong,cls:"bad"},1); });
  function say(cls,...kids){ coachBox.replaceChildren(el("div",{class:"feedback "+cls},...kids)); reveal.style.display="";
    if(window.innerWidth<=620){ const f=coachBox.firstElementChild; if(f&&f.scrollIntoView) f.scrollIntoView({block:"nearest"}); } }
  function grade(q){
    srsGrade(e.id, dict?"enfr":dir, q);
    if(q>=3)sess.ok++; else sess.wrong.push(e.id);
    (sess.log||(sess.log=[])).push({id:e.id,q,given:inp.value.trim(),tries});
    if(dir==="enfr") markTried(e.id);                   /* every writing attempt: each word must be tried */
    if(dir==="enfr" && q>=3) markWritten(e.id);          /* writing correct: counts towards the list */
    if(sess.flow) flowNext(e.id, dir, q);
  }
  function doCheck(){
    if(done)return;
    const res=targetLang? checkFr(inp.value,e,e.en[0]) : checkEn(inp.value,e);
    if(sess.silent){                                     /* self-check: no hints, blanks allowed */
      done=true; const q=res?res.q:1; grade(q);
      sess.answers.push({id:e.id,dir,given:inp.value.trim(),q});
      sess.i++; renderQ(); return;
    }
    if(!res)return;
    if(askSib){                                          /* second go: the list's own word */
      const own=frTiers(normFr(inp.value), e[K], true);
      if(own && own.q>=3) return finish({...own,msg:T.coachBoth,cls:"good"},5);
      return finish(askSib,4);
    }
    if(res.q>=3){
      const altW = res.alt ? res.alt[K][0] : res.altTxt;
      if(targetLang && tries===0 && altW){
        askSib=res; tries=1;
        say("good",...T.coachSib(altW, e.en[0]),
            el("span",{class:"note"},T.coachHint,coachPattern(e[K][0],1)));
        reveal.textContent=T.coachSkip;
        inp.value=""; setTimeout(()=>inp.focus(),30); return;
      }
      const q = tries===0 ? res.q : tries===1 ? Math.min(res.q,3) : 2;
      return finish(tries===0 ? res : {...res, msg: tries===1 ? T.coachGot1 : T.coachGot2}, q);
    }
    lastRes=res;
    if(tries<2){ tries++; say("info",...coachMsg(res, tries)); setTimeout(()=>inp.select(),30); return; }
    finish(res,1);
  }
  function coachMsg(res, level){
    const ans=inp.value.trim();
    if(level===2){
      if(e.cues && targetLang){ const mx=mixUp(inp.value,e);
        return [mx? "No — that's "+mx[K][0]+". " : "", T.coachMore, el("b",null,e.clue[1])]; }
      if(e.cues) return [el("span",null,"Still not it. Any short description counts — e.g. “the neighbour”, “the lawyer”. In French: ",e.clue[0])];
      if(e.clue) return targetLang ? [T.coachMore, el("b",null,e.clue[1]||e.clue[0])]
                                   : [el("span",null,"Still not it. Any English name of it counts, or where it sits politically (e.g. “the far right”, “the centre-left”).")];
      const tgt = targetLang ? e[K][0] : e.en[0];
      return [T.coachMore, coachPattern(tgt,2)];
    }
    const out=[];
    if(targetLang && e.cues){
      const mx=mixUp(ans, e);
      if(mx) out.push(el("span",null,"No — "+mx[K][0]+" is ",el("i",null,mx.cues[0]),". "));
      else out.push(T.coachNot);
      const other=e.cues.length>1? e.cues[(cueI+1)%e.cues.length] : null;
      out.push(el("span",null," Another clue: ",el("i",null, other||e.clue[0]),
        other? el("span",{class:"note"},"In French: ",e.clue[0]) : ""));
      return out;
    }
    if(targetLang){
      if(res.msg===T.artWrong) return [T.coachArt];
      const rf=stripAcc(stripArt(normFr(ans)));
      const means=[...(FORM_SENSE[rf]||[])].filter(g=>!e.en.some(x=>xCanonEn(x)===g));
      const fam=e[K].some(v=>sameFamily(rf, stripAcc(stripArt(normFr(v)))));
      if(means.length) out.push(...T.coachMeans(ans, means.slice(0,2).join(" ; ")));
      if(fam) out.push(T.coachFamily); else if(!means.length) out.push(T.coachNot);
      out.push(...T.coachAsk(e.en[0]));
      const also=e.en.slice(1).filter(g=>xCanonEn(g)!==xCanonEn(e.en[0]));
      out.push(e.clue ? el("span",{class:"note"},"Clue: ",e.clue[0]," Any of its names counts.")
        : el("span",{class:"note"},T.coachHint,coachPattern(e[K][0],1),
        also.length? T.coachAlso(also.slice(0,2).join(" ; ")) : ""));
    } else {
      const other=(GLOSSKEY_TO_ENTRIES[glossKey(ans)]||[]).filter(x=>x.id!==e.id);
      if(other.length) out.push(...T.coachRecOther(ans, other[0][K][0]));
      else out.push(T.coachNot);
      out.push(...T.coachRecAsk(e[K][0]));
      out.push(e.cues ? el("span",{class:"note"},"Clue: ",e.clue[0],". Who is this person in the story?")
        : e.clue ? el("span",{class:"note"},"Clue: think of who leads it and where it sits — left, centre or right.")
        : el("span",{class:"note"},T.coachHint,coachPattern(e.en[0],1)));
    }
    return out;
  }
  function finish(res, q){
    if(done)return;
    done=true; grade(q);
    inp.disabled=true; check.disabled=true; reveal.remove(); coachBox.replaceChildren();
    hidePad();
    let sibs="";
    if(targetLang && q<3){
      const oth=sibsOf(e.en[0], e).map(x=>x[K][0]).filter(v=>!e[K].includes(v));
      if(oth.length) sibs=[...new Set(oth)].slice(0,3).join(" ; ");
    }
    const fb=el("div",{class:"feedback "+(q>=3?"good":"bad")},res.msg,
        sibs? el("span",{class:"note"},T.sibNote,sibs):null,
        res.alt? el("span",{class:"note"},...T.altNote(res.alt[K][0])):
        res.altTxt? el("span",{class:"note"},...T.altNote(res.altTxt)):null,
        el("span",{class:"note"},
          el("b",null,formsTxt(e))," ",speakBtn(e[K][0],true)," — ",glossTxt(e)));
    /* Any card can be glossed with one English word where several are right —
       "unbowed" for "unsubdued". The student judges against the model answer,
       and the claim is recorded so the list can be corrected. */
    /* after coaching, only a still-wrong answer can be claimed */
    if(tries===0 ? q<4 : res.q<3){
      const sg=el("button",{class:"btn small ghost",style:"margin-top:10px",onclick:()=>{
        const r=srsGet(rk(e.id, dict?"enfr":dir));
        r.seen--; if(q>=3)r.ok--; logAns(e.id,-1);                 // undo the automatic mark
        srsGrade(e.id, dict?"enfr":dir, 4);
        if(dir==="enfr") markWritten(e.id);
        if(sess.flow && q<3) flowUpgrade(e.id, dir);
        if(q<3){ sess.ok++; const i=sess.wrong.lastIndexOf(e.id); if(i>=0)sess.wrong.splice(i,1); }
        S.claims = S.claims || [];
        S.claims.push({id:e.id, d:(dict?"enfr":dir), a:String(inp.value||"").slice(0,60),
                       g:e.en[0], t:Date.now()});
        if(S.claims.length>60) S.claims = S.claims.slice(-60);
        save();
        sg.disabled=true; sg.textContent=T.selfDone; fb.className="feedback good";
      }},T.selfOk);
      fb.append(sg);
    }
    card.append(fb, nextBtn());
    autoSpeak(e[K][0]);                                        // correct form revealed → say it
  }
  check.addEventListener("click",doCheck);
  inp.addEventListener("keydown",ev=>{if(ev.key==="Enter")doCheck()});
  row.append(check, reveal);
  card.append(inp,row,coachBox);
  v.append(card);
  if(targetLang) showPad(inp);
  if(!dict && !enfr) setTimeout(()=>autoSpeak(e[K][0]),220);   // target word on screen → say it
  setTimeout(()=>inp.focus(),50);
}
function nextBtn(){
  const b=el("button",{class:"btn primary",onclick:()=>{sess.i++;renderQ()}},T.next);
  setTimeout(()=>b.focus(),50);
  return el("div",{class:"btn-row"},b);
}

/* ---- Signalled answers -------------------------------------------------
   A student pressing "my version counts too" is telling the teacher the list
   is wrong. That has to reach the teacher without waiting for them to hand a
   code in, so the claims are batched and sent once, at the end of the lesson. */
function pendingClaims(){ return (S.claims||[]).filter(c=>!c.s && !isOwn(c.id)); }
function markClaimsSent(){ (S.claims||[]).forEach(c=>c.s=1); save(); }
function claimLine(c){
  const e=byId[c.id];
  return (e?e[K][0]:c.id)+" ["+c.id+"] — "+c.g+" \u2192 "+c.a;
}
function pushAlert(){
  const p=pendingClaims();
  if(!p.length || !CFG.ALERT_URL) return false;
  try{
    fetch(CFG.ALERT_URL,{method:"POST",mode:"no-cors",keepalive:true,
      headers:{"Content-Type":"text/plain;charset=UTF-8"},
      body:JSON.stringify({app:CFG.prefix,lang:CFG.key,
        who:S.name||T.noName, sid:S.sid||"", when:new Date().toISOString(),
        items:p.map(c=>({id:c.id, word:(byId[c.id]?byId[c.id][K][0]:""),
                         list:c.g, typed:c.a, dir:c.d}))})});
    markClaimsSent();
    return true;
  }catch(e){ return false; }            // never let this break the lesson
}
function claimPanel(){
  const p=pendingClaims();
  if(!p.length) return null;
  const sentAuto=pushAlert();
  const card=el("div",{class:"card",style:"margin-top:14px;border-color:var(--or,#c07a00)"},
    el("h3",null,"\u2691 "+T.flagTitle),
    el("div",{style:"margin-top:6px;font-size:.9rem"},
      p.map(c=>el("div",{style:"padding:3px 0"},claimLine(c)))),
    el("p",{class:"lede",style:"margin:8px 0 0"},sentAuto?T.flagAuto:T.flagLede));
  if(!sentAuto && CFG.FORMS_URL && CFG.FORMS_FIELD_FLAG){
    /* The report rides on the form the student already uses, and carries their
       progress code with it, so the code question can stay compulsory. */
    /* This used to build its own address, and with the code field unset it sent
       the teacher a report carrying no progress code and left nothing on the
       clipboard either. It now goes through the one send route, so the flagged
       answers ride along with the name and the code like everything else. */
    const b=el("button",{class:"btn",onclick:async()=>{
      b.disabled=true;
      await sendNow("&"+CFG.FORMS_FIELD_FLAG+"="+encodeURIComponent(p.map(claimLine).join("  |  ")));
      markClaimsSent(); b.textContent=T.flagSent;
    }},T.flagSend);
    card.append(el("div",{class:"btn-row"},b));
  }
  return card;
}
/* ───────── revision sheets (Word) — for learning, not just proof of work ───────── */
function siteName(){ return (document.title||"Vocabulary").split(/[—|·-]/)[0].trim(); }
function stampDate(){ const d=new Date(),p=n=>(n<10?"0":"")+n; return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate()); }
function revForms(e){ const f=e[K]; return f.length>6 ? f.slice(0,6).join(" ; ")+" ; …" : f.join(" ; "); }
function revGloss(e){ return e.cues ? e.cues.join(" · ") : e.en.slice(0,5).join(" ; "); }
function revEntry(d, e, extra){
  d.bullet([{t:e[K][0],b:1}, e[K].length>1 && !e.cues ? {t:"  ("+e[K].slice(1,6).join(" ; ")+(e[K].length>6?" ; …":"")+")",color:"404040"} : "",
            "  —  ", e.cues ? {t:"who? "+e.cues.join(" · "),i:1} : e.en.slice(0,5).join(" ; ")], {keepNext: !!extra});
  if(e.clue && !e.cues) d.p("Clue: "+e.clue[0], {indent:600, size:9.5, color:"1F4E79", after:40});
  if(extra) d.p(extra, {indent:600, size:9.5, color:"A5281B", after:60});
}
function revTable(d, ids){
  const rows=[[CFG.key==="fr"?"French":"Spanish","English"]];
  ids.forEach(id=>{ const e=byId[id]; if(e) rows.push([[{t:e[K][0],b:1}, e[K].length>1 && !e.cues ? " ; "+e[K].slice(1,5).join(" ; ") : ""], revGloss(e)]); });
  d.table(rows,{head:true,widths:[45,55],size:10});
}
function revisionDocx(){
  if(!window.BBADocx){ alert("Sorry — the download is not available in this browser."); return; }
  /* ONE side of A4: dense tables, a line budget, everything cut to fit */
  const D=BBADocx.create({size:8.5, margin:567, line:228}), W=10772, BUD=86, GREY="6E6E6E", RED="A5281B", GREEN="1D5A3A", NAVY="14283F";
  let used=0;
  const cut=(t,n)=>{ t=String(t||"").replace(/\s+/g," ").trim(); return t.length>n ? t.slice(0,n-1).replace(/\s+\S*$/,"")+"…" : t; };
  const lines=(t,c)=>Math.max(1,Math.ceil(String(t||"").length/c));
  const head=t=>{ D.p([{t,b:1,color:NAVY,size:9.5}],{before:70,after:10,keepNext:true}); used+=1.4; };
  const exam=sess.lid==="exam";
  const log=exam ? (sess.answers||[]).map(a=>({id:a.id,q:a.q,given:a.given,tries:0})) : (sess.log||[]);
  const worst={}; log.forEach(r=>{ if(!worst[r.id] || r.q<worst[r.id].q) worst[r.id]=r; });
  const all=Object.values(worst).filter(r=>byId[r.id]);
  const weak=all.filter(r=>r.q<3 || (r.tries>0 && r.q<5));
  const near=all.filter(r=>r.q>=3 && r.q<5 && !(r.tries>0));
  const good=all.filter(r=>r.q>=5 && !(r.tries>0));
  const TL=CFG.key==="fr"?"French":"Spanish";
  D.p([{t:siteName()+" · "+(sess.label||""),b:1,size:12,color:NAVY},{t:"   "+(S.name||"Name: ……………")+"  ·  "+stampDate()+"  ·  "+sess.ok+" / "+sess.queue.length+" right",size:8.5,color:GREY}],{after:20}); used+=2;
  head("1 · Revise these first"+(weak.length?" ("+weak.length+")":" — nothing: every word first time"));
  if(weak.length){
    const rows=[[TL+" (; = or)","English","You wrote"]]; let shown=0; used+=1;
    for(const r of weak){
      const e=byId[r.id], f=e.cues? e[K][0] : cut(e[K].join(" ; "),70), g=e.cues? cut(e.cues.join(" · "),150) : cut(e.en.slice(0,4).join(" ; "),70);
      const y=r.q<3 ? cut(r.given||"—",30) : (r.tries>1?"2 hints":"1 hint");
      const h=Math.max(lines(f,40),lines(g,48),lines(y,18));
      if(used+h>BUD*0.5 && shown) break;
      rows.push([[{t:e[K][0],b:1}].concat(!e.cues && e[K].length>1 ? [{t:cut(" ; "+e[K].slice(1).join(" ; "),60),color:"404040"}] : []), g, [{t:y,color:r.q<3?RED:GREY}]]);
      used+=h; shown++;
    }
    D.table(rows,{head:true,widths:[38,46,16],size:8.5,total:W});
    if(shown<weak.length){ D.p("+ "+(weak.length-shown)+" more: they come back first in Review.",{size:8,color:GREY,after:10}); used+=1; }
  }
  if(near.length){
    head("2 · Nearly — the exact form");
    const runs=[]; let len=0;
    near.forEach((r,i)=>{ const e=byId[r.id]; if(i) runs.push({t:"  ·  ",color:GREY}); runs.push({t:e[K][0],b:1},{t:r.given?" (not "+cut(r.given,30)+")":"",color:RED}); len+=e[K][0].length+(r.given?r.given.length+8:0)+5; });
    D.p(runs,{after:10}); used+=Math.ceil(len/135);
  }
  if(good.length){
    head((near.length?"3":"2")+" · You knew these ("+good.length+")");
    const t=good.map(r=>byId[r.id][K][0]).join("  ·  "); D.p(cut(t, Math.max(200,(BUD*0.62-used)*135)),{after:10}); used+=lines(t,135);
  }
  const lid=sess.lid, uid=lid&&lid.split(".")[0];
  if(UNITS[uid] && UNITS[uid].lessons[lid] && used<BUD-6){
    const L=UNITS[uid].lessons[lid];
    head("The whole list — cover one column, test yourself · "+cut(L.title,70));
    const ids=L.ids.filter(id=>byId[id]), rows=[[TL,"English",TL,"English"]], per=Math.ceil(ids.length/2);
    let room=Math.floor(BUD-used-2), n=0;
    for(let i=0;i<per && room>0;i++){
      const a=byId[ids[i]], b=ids[i+per]?byId[ids[i+per]]:null;
      const cell=e=>e?[[{t:cut(e.cues?e[K][0]:e[K].slice(0,2).join(" ; "),40),b:1}], cut(e.cues?e.cues[0]:e.en.slice(0,2).join(" ; "),40)]:["",""];
      const ca=cell(a), cb=cell(b); rows.push([ca[0],ca[1],cb[0],cb[1]]); room-=1.15; n+= b?2:1;
    }
    D.table(rows,{head:true,widths:[24,26,24,26],size:8,total:W});
    if(n<ids.length) D.p("+ "+(ids.length-n)+" more on the list page (Word button there).",{size:8,color:GREY,after:0});
  }
  D.save(siteName()+" - revision - "+(sess.label||"session").replace(/[·:]/g,"-")+(S.name?" - "+S.name:"")+" - "+stampDate()+".docx");
}
function listDocx(uid,lid){
  if(!window.BBADocx) return;
  const u=UNITS[uid], L=u.lessons[lid], D=BBADocx.create({size:8.5, margin:567, line:228}), TL=CFG.key==="fr"?"French":"Spanish";
  const ids=L.ids.filter(id=>byId[id]), per=Math.ceil(ids.length/2), rows=[[TL+" (; = or)","English",TL+" (; = or)","English"]];
  const cell=e=>e?[[{t:e.cues?e[K][0]:e[K].slice(0,3).join(" ; "),b:1}], e.cues?e.cues[0]:e.en.slice(0,3).join(" ; ")]:["",""];
  for(let i=0;i<per;i++){ const a=cell(byId[ids[i]]), b=cell(ids[i+per]?byId[ids[i+per]]:null); rows.push([a[0],a[1],b[0],b[1]]); }
  D.p([{t:siteName()+" · "+uid+" "+u.name,b:1,size:12,color:"14283F"},{t:"   "+L.title+" ("+ids.length+")",size:8.5,color:"6E6E6E"}],{after:40});
  D.table(rows,{head:true,widths:[24,26,24,26],size:8,total:10772});
  D.p("Cover one column, say and write the other, then check.",{size:8,color:"6E6E6E",after:0});
  D.save(siteName()+" - "+uid+" "+lid+" - list.docx");
}
function revisionCard(){
  return el("div",{class:"card"},
    el("h3",null,"Your revision sheet"),
    el("p",{class:"send-what"},"A Word file to keep: the words to revise first (with what you wrote), the slips to watch, and the whole list."),
    el("div",{class:"btn-row"},el("button",{class:"btn primary",onclick:revisionDocx},"Download my revision sheet (Word)")));
}
addEventListener("pagehide", ()=>{ try{ pushAlert(); }catch(e){} });
function sessionEnd(v){
  hidePad();
  v.innerHTML="";
  S.sessions.push({t:Date.now(),n:sess.queue.length,ok:sess.ok,label:sess.label,lid:sess.lid});
  save();
  v.append(
    el("h2",null,T.sessDone),
    el("div",{class:"kpi-row"},
      kpi(sess.queue.length,T.qs), kpi(sess.ok,T.right), kpi(pct(sess.ok,sess.queue.length)+" %",T.prec)),
    /* above the list of words to review, which can run to thirty lines:
       a panel below that is a panel nobody scrolls to */
    sendPanel(),
    revisionCard(),
    sess.wrong.length? el("div",{class:"card"},
      el("h3",null,T.toReview),
      el("div",{style:"margin-top:8px"},
        [...new Set(sess.wrong)].filter(id=>byId[id]).map(id=>el("div",{style:"padding:4px 0;border-bottom:1px solid var(--line)"},
          el("b",null,formsTxt(byId[id]))," ",speakBtn(byId[id][K][0],true)," — ",glossTxt(byId[id]))))):null,
    claimPanel(),
    el("div",{class:"btn-row"},
      el("button",{class:"btn primary",onclick:sess.back},T.cont),
      el("button",{class:"btn",onclick:()=>go("suivi")},T.seeProgress)));
  renderSendBar();
}
/* self-check: an answer marked wrong can be claimed here too, as in practice.
   The claim corrects the score and is reported so that the list can be widened. */
function examClaim(a,e){
  const b=el("button",{class:"btn small ghost",style:"margin-top:6px",onclick:()=>{
    if(b.disabled) return;
    const r=srsGet(rk(e.id,a.dir)); r.seen--; logAns(e.id,-1);
    srsGrade(e.id,a.dir,4); if(a.dir==="enfr") markWritten(e.id);
    a.q=4; sess.ok++; const i=sess.wrong.lastIndexOf(e.id); if(i>=0) sess.wrong.splice(i,1);
    (sess.log||[]).forEach(x=>{ if(x.id===e.id) x.q=4; });
    const p=pct(sess.ok,sess.queue.length), X=S.exams[S.exams.length-1], Y=S.sessions[S.sessions.length-1];
    if(X){ X.ok=sess.ok; X.pct=p; } if(Y) Y.ok=sess.ok;
    S.claims=S.claims||[]; S.claims.push({id:e.id,d:a.dir,a:String(a.given).slice(0,60),g:e.en[0],t:Date.now()});
    if(S.claims.length>60) S.claims=S.claims.slice(-60);
    save(); b.disabled=true; b.textContent=T.selfDone;
    const k=$("#view-examen .kpi-row"); if(k) k.replaceWith(el("div",{class:"kpi-row"},kpi(sess.queue.length,T.qs),kpi(sess.ok,T.right),kpi(p+" %",T.examScore)));
  }},T.selfOk);
  return b;
}
function examEnd(v){
  hidePad(); v.innerHTML="";
  const p=pct(sess.ok,sess.queue.length);
  S.exams.push({t:Date.now(),units:[...examUnits],n:sess.queue.length,ok:sess.ok,pct:p});
  S.sessions.push({t:Date.now(),n:sess.queue.length,ok:sess.ok,label:T.examLabel,lid:"exam"});save();
  v.append(
    el("h2",null,T.examDone),
    el("div",{class:"kpi-row"},
      kpi(sess.queue.length,T.qs), kpi(sess.ok,T.right), kpi(p+" %",T.examScore)),
    sendPanel(), revisionCard());
  const wrongs=sess.answers.filter(a=>a.q<3);
  if(wrongs.length){
    const card=el("div",{class:"card"},el("h3",null,T.examWrong));
    wrongs.forEach(a=>{
      const e=byId[a.id]; if(!e) return;
      card.append(el("div",{style:"padding:6px 0;border-bottom:1px solid var(--line)"},
        el("div",null,el("b",null,formsTxt(e))," ",speakBtn(e[K][0],true)," — ",glossTxt(e)),
        el("div",{style:"font-size:.85rem;color:var(--rouge)"},T.examGiven+": "+(a.given||T.examNone)),
        a.given? examClaim(a,e) : null));
    });
    v.append(card);
  }
  v.append(el("div",{class:"btn-row"},
    el("button",{class:"btn primary",onclick:renderExamConfig},T.examAgain),
    el("button",{class:"btn",onclick:()=>go("suivi")},T.seeProgress)));
  renderSendBar();
}

/* ═════════ SUIVI ═════════ */
function renderSuivi(){
  const v=$("#view-suivi"); v.innerHTML="";
  const seenIds=CORPUS.map(e=>e.id).filter(isSeen);
  const mast=seenIds.filter(isMastered).length, mastC=seenIds.filter(isMasteredC).length;
  const dueN=CORPUS.reduce((n,e)=>n+dueDirs(e.id).length,0);
  let fa=0,fc=0,ra=0,rc=0;
  CORPUS.forEach(e=>{
    const f=recOf(e.id,"f"); if(f){fa+=f.seen;fc+=f.ok}
    const r=recOf(e.id,"r"); if(r){ra+=r.seen;rc+=r.ok}
  });
  v.append(
    el("h2",null,T.progressTitle),
    el("p",{class:"lede"},T.progressLede),
    el("div",{class:"kpi-row"},
      kpi(seenIds.length,T.kSeen+CORPUS.length),
      kpi(ra?pct(rc,ra)+" %":"—",T.kRec),
      kpi(fa?pct(fc,fa)+" %":"—",T.kProd),
      kpi(mastC,T.kMastC),
      kpi(mast,T.kMast),
      kpi(dueN,T.kDue)),
    el("p",{class:"lede",style:"font-size:.9rem;margin-top:8px"},T.kExplain),
    el("div",{class:"section-label"},T.byUnit));
  const tbl=el("table",{class:"stats"},
    el("thead",null,el("tr",null,el("th",null,T.thUnit),el("th",null,T.thSeen),el("th",null,T.thMast),el("th",null,T.thAccC),el("th",null,T.thAccP),el("th",null,""))));
  const tb=el("tbody");
  UNIT_ORDER.forEach(uid=>{
    const u=UNITS[uid], s=u.ids.filter(isSeen), m=u.ids.filter(isMastered);
    let ua=0,uc=0; u.ids.forEach(id=>["f","r"].forEach(d=>{const r=recOf(id,d);if(r){ua+=r.seen;uc+=r.ok}}));
    const acc=pct(uc,ua), ds=dirStats(u.ids);
    tb.append(el("tr",null,
      el("td",null,el("b",null,uid)," ",u.name),
      el("td",{class:"num"},`${s.length}/${u.ids.length}`),
      el("td",{class:"num"},String(m.length)),
      el("td",{class:"num"},ds.c==null?"—":ds.c+" %"),
      el("td",{class:"num"},ds.p==null?"—":ds.p+" %"),
      el("td",null,el("div",{class:"bar"},el("i",{class:acc<60?"low":acc<80?"warn":"",style:"width:"+(ua?acc:0)+"%"})))));
  });
  tbl.append(tb); v.append(tbl);

  /* weakest lessons */
  const rows=[];
  UNIT_ORDER.forEach(uid=>UNITS[uid].lessonOrder.forEach(lid=>{
    let la=0,lc=0; UNITS[uid].lessons[lid].ids.forEach(id=>["f","r"].forEach(d=>{const r=recOf(id,d);if(r){la+=r.seen;lc+=r.ok}}));
    if(la>=5)rows.push({uid,lid,title:UNITS[uid].lessons[lid].title,acc:pct(lc,la)});
  }));
  rows.sort((x,y)=>x.acc-y.acc);
  v.append(el("div",{class:"section-label"},T.weakLessons));
  if(!rows.length)v.append(el("p",{style:"color:var(--muted)"},T.weakEmpty));
  else{
    const w=el("div",{class:"card"});
    rows.slice(0,8).forEach(r=>w.append(el("div",{style:"display:flex;gap:10px;align-items:center;padding:5px 0;border-bottom:1px solid var(--line)"},
      el("div",{style:"flex:1"},el("b",null,T.weakLine(r.uid,r.lid.split(".")[1]))," — "+r.title),
      el("span",{class:"session-count"},r.acc+" %"),
      el("button",{class:"btn small primary",onclick:()=>startLesson(r.uid,r.lid)},T.practise))));
    v.append(w);
  }

  /* exam history */
  if(S.exams.length){
    v.append(el("div",{class:"section-label"},T.examsHist));
    const w=el("div",{class:"card"});
    S.exams.slice(-8).reverse().forEach(x=>w.append(el("div",{style:"display:flex;gap:12px;padding:4px 0;border-bottom:1px solid var(--line)"},
      el("span",{class:"session-count"},new Date(x.t).toLocaleDateString()),
      el("span",{style:"flex:1"},x.units.join(", ")),
      el("b",null,x.pct+" %"),
      el("span",{class:"session-count"},x.ok+"/"+x.n))));
    v.append(w);
  }

  /* export */
  const code=buildExportCode();
  const ta=el("textarea",{class:"code",readonly:""},code);
  v.append(el("div",{class:"section-label"},T.sendTitle),
    el("div",{class:"card"},
      el("p",{style:"margin:0 0 10px"},CFG.FORMS_URL?((CFG.FORMS_FIELD_NAME&&CFG.FORMS_FIELD_CODE)?T.sendFormsTxt:T.sendPasteTxt):T.sendCopyTxt),
      ta,
      el("div",{class:"btn-row"},
        CFG.FORMS_URL? el("button",{class:"btn primary",onclick:sendNow},T.sendForms):null,
        el("button",{class:"btn"+(CFG.FORMS_URL?" ghost":" primary"),onclick:async()=>{try{await navigator.clipboard.writeText(code)}catch(e){ta.select();document.execCommand("copy")}}},T.copyCode),
        el("button",{class:"btn ghost",onclick:downloadBackup},T.backup),
        el("button",{class:"btn ghost",onclick:restoreBackup},T.restore),
        el("button",{class:"btn ghost",style:"color:var(--rouge);border-color:var(--rouge)",onclick:()=>{
          if(confirm(T.resetConfirm)){localStorage.removeItem(CFG.ls);S=load();renderSuivi()}
        }},T.reset))));
}
/* LZ78-style text compression, after lz-string by Pieroxy (MIT licence), writing only
   letters, digits, - and _ so that a code can travel in a form's address unchanged. */
var CODE64="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function squeeze(s){
  var dict={}, fresh={}, w="", enlarge=2, size=3, bits=2, out="", val=0, pos=0;
  function put(n,v){ for(var i=0;i<n;i++){ val=(val<<1)|(v&1); if(++pos===6){ out+=CODE64.charAt(val); pos=0; val=0; } v>>=1; } }
  function grow(){ if(--enlarge===0){ enlarge=Math.pow(2,bits); bits++; } }
  function emit(){
    if(Object.prototype.hasOwnProperty.call(fresh,w)){
      var c=w.charCodeAt(0);
      if(c<256){ put(bits,0); put(8,c); } else { put(bits,1); put(16,c); }
      grow(); delete fresh[w];
    } else put(bits,dict[w]);
    grow();
  }
  for(var i=0;i<s.length;i++){
    var c=s.charAt(i);
    if(!Object.prototype.hasOwnProperty.call(dict,c)){ dict[c]=size++; fresh[c]=true; }
    if(Object.prototype.hasOwnProperty.call(dict,w+c)) w+=c;
    else { emit(); dict[w+c]=size++; w=c; }
  }
  if(w!=="") emit();
  put(bits,2);
  while(pos) put(1,0);
  return out;
}
/* The day a list was first completed: every word written, and enough of them right. */
function listFinished(lid){
  const L=(UNITS[lid.split(".")[0]]||{lessons:{}}).lessons[lid];
  return !!L && L.ids.length>0 && listDone(lid,0);
}
function noteFinished(id){
  try{
    const e=byId[id], lid=e&&e.lesson; if(!lid) return;
    S.fin=S.fin||{};
    if(!S.fin[lid] && listFinished(lid)){ S.fin[lid]=Math.floor(Date.now()/DAY); save(); }
  }catch(err){}
}
/* lists completed before this was kept: the last day they were worked on */
function finishedDays(){
  S.fin=S.fin||{};
  UNIT_ORDER.forEach(uid=>UNITS[uid].lessonOrder.forEach(lid=>{
    if(S.fin[lid] || !listFinished(lid)) return;
    let d=0;
    Object.keys(S.ans||{}).forEach(k=>{ if(S.ans[k][lid] && +k>d) d=+k; });
    (S.sessions||[]).forEach(x=>{ if(x.lid===lid && x.t/DAY>d) d=Math.floor(x.t/DAY); });
    if(d) S.fin[lid]=d;
  }));
  save();
  const out={}; Object.keys(S.fin).forEach(lid=>{ if(!isOwn(lid) && listFinished(lid)) out[lid]=S.fin[lid]; });
  return out;
}
/* the lists a teacher made (own-lists.js): [id, title, words practised, words, % right, answers, words written, written right, day finished].
   The most recent twelve. The homework tracker and the dashboard show them as "Own list: title". */
function ownPart(){
  const U=UNITS[OWNU]; if(!U) return [];
  finishedDays();
  return U.lessonOrder.map(lid=>{
    const L=U.lessons[lid], c=typeof listCounts==="function"?listCounts(lid,0):null;
    let seen=0,ok=0,n=0; const got={};
    Object.keys(S.srs).forEach(k=>{ if(k.indexOf(lid+".")!==0) return; const r=S.srs[k]; if(!(r.seen>0)) return; n+=r.seen; ok+=r.ok; got[k.slice(0,k.lastIndexOf("|"))]=1; });
    seen=Object.keys(got).length;
    return [lid,L.title,Math.min(seen,L.ids.length),L.ids.length,pct(ok,n),n,c?c.tried:0,c?c.right:0,(S.fin||{})[lid]||0];
  }).filter(x=>x[2]>0).slice(0,12);
}
function buildExportCode(){
  const u={}, SITE=CORPUS.filter(e=>e.unit!==OWNU), ORDER=UNIT_ORDER.filter(x=>x!==OWNU);
  ORDER.forEach(uid=>{
    const ids=UNITS[uid].ids, s=ids.filter(isSeen);
    if(!s.length)return;
    let a=0,c=0; ids.forEach(id=>["f","r"].forEach(d=>{const r=recOf(id,d);if(r){a+=r.seen;c+=r.ok}}));
    const ds=dirStats(ids);
    u[uid]=[s.length,ids.length,ids.filter(isMastered).length,pct(c,a),a,ds.c,ds.p,ids.filter(isMasteredC).length];   /* …, comprehension %, production %, comprehension-mastered */   /* …, answered (all time) */
  });
  const l=[];
  const _a2=assignment(); const TS=_a2?ansSince(_a2.since):null;
  ORDER.forEach(uid=>UNITS[uid].lessonOrder.forEach(lid=>{
    const ids=UNITS[uid].lessons[lid].ids;
    const s=ids.filter(isSeen); if(!s.length)return;
    let a=0,c=0; ids.forEach(id=>["f","r"].forEach(d=>{const r=recOf(id,d);if(r){a+=r.seen;c+=r.ok}}));
    l.push([lid,s.length,ids.length,pct(c,a),a,ids.filter(isMastered).length,TS?(TS[lid]||0):null,
            _a2?ids.filter(id=>(S.wr||{})[id]>=_a2.since).length:null,dirStats(ids).c,dirStats(ids).p,
            _a2?ids.filter(id=>(S.wt||{})[id]>=_a2.since||(S.wr||{})[id]>=_a2.since).length:null]);   /* …, words tried in writing since the task */   /* …, words written correctly since the task */   /* …, answered all time, mastered, answered since the task */
  }));
  const x=S.exams.slice(-5).map(e2=>[Math.round(e2.t/DAY),e2.pct,e2.n]);
  const a2=assignment();
  /* answers the student claimed were also right — the teacher decides */
  const cl=(S.claims||[]).filter(c=>!isOwn(c.id)).slice(-25).map(c=>[c.id,c.a,c.g]);
  const payload={v:2,n:S.name||T.noName,t:Date.now(),k:S.cls||"",
    c:cl,
    o:{seen:SITE.map(e=>e.id).filter(isSeen).length,total:SITE.length,
       mast:SITE.map(e=>e.id).filter(isMastered).length,sess:S.sessions.filter(x=>!isOwn(x.lid)).length,lee:leeches().length,
       ans:Object.keys(S.srs).filter(k=>!isOwn(k)).reduce((n,k)=>n+(S.srs[k].seen||0),0),
       ansW:Object.keys(S.srs).filter(k=>!isOwn(k)).reduce((n,k)=>n+(/\|f$/.test(k)?(S.srs[k].seen||0):0),0),
       ansR:Object.keys(S.srs).filter(k=>!isOwn(k)).reduce((n,k)=>n+(/\|r$/.test(k)?(S.srs[k].seen||0):0),0),
       ansT:TS?Object.keys(TS).filter(k=>!isOwn(k)).reduce((n,k)=>n+TS[k],0):null, ts:_a2?Math.floor(_a2.since/DAY):null,
       accC:dirStats(SITE.map(e=>e.id)).c, accP:dirStats(SITE.map(e=>e.id)).p, mastC:SITE.map(e=>e.id).filter(isMasteredC).length},
    u,l,x, a:a2?{lab:a2.label,done:a2.done}:null};
  /* for the homework tracker: when each list was first completed, and words tried and right in writing */
  payload.fin=finishedDays();
  const mine=ownPart(); if(mine.length) payload.own=mine;
  payload.wt={}; l.forEach(r=>{ const c=listCounts(r[0],0); if(c&&c.tried) payload.wt[r[0]]=[c.tried,c.right]; });
  return CFG.prefix+squeeze(JSON.stringify(payload));
}
function downloadBackup(){
  const blob=new Blob([JSON.stringify(S)],{type:"application/json"});
  const a=el("a",{href:URL.createObjectURL(blob),download:T.backupFile});a.click();
}
function restoreBackup(){
  const inp=el("input",{type:"file",accept:".json"});
  inp.addEventListener("change",()=>{
    const f=inp.files[0];if(!f)return;
    const r=new FileReader();
    r.onload=()=>{try{const s=JSON.parse(r.result);if(!s.srs)throw 0;localStorage.setItem(CFG.ls,r.result);S=load();save();renderSuivi();alert(T.restored)}
      catch(e){alert(T.badFile)}};
    r.readAsText(f);
  });
  inp.click();
}

/* ───────── deep links ─────────
   A homework link has to land on one list, not on the front page. The hash
   carries a lesson id — #U6.1 opens that list's start screen, #U6 opens the
   unit with its lists showing — so a cell in the scheme of work can point a
   student straight at the words they were set.

   Ids are matched case-insensitively, and #U6.1/practicar deals the first
   card immediately. An id that no longer exists falls back to the front page
   rather than a blank screen, so a link in an old spreadsheet still works. */
function deepLink(){
  /* Both forms are accepted. The fragment is the tidy one; the query string
     is the one that survives being pasted through Teams, SharePoint and mail
     clients, some of which drop everything after the #. */
  var h = "";
  try {
    h = decodeURIComponent((location.hash || "").replace(/^#\/?/, "")).trim();
    if(!h){
      var q = /[?&](?:l|lista|liste|lesson|lec|list)=([^&]+)/i.exec(location.search || "");
      if(q) h = decodeURIComponent(q[1]).trim();
    }
  } catch(e){ h = (location.hash || "").replace(/^#\/?/, "").trim(); }
  if(!h) return false;
  var go2 = /\/(practicar|practise|pratiquer|go)$/i.test(h);
  h = h.replace(/\/(practicar|practise|pratiquer|go)$/i, "");
  var m = /^([A-Za-z][A-Za-z0-9]*)(?:[.\-_](\d+))?$/.exec(h);
  if(!m) return false;
  var uid = UNIT_ORDER.filter(function(u){ return u.toLowerCase() === m[1].toLowerCase(); })[0];
  if(!uid) return false;
  if(m[2]){
    var lid = uid + "." + m[2];
    if(UNITS[uid] && UNITS[uid].lessons[lid]){
      startLesson(uid, lid);
      if(go2){ var b = document.querySelector("#view-accueil .btn.primary"); if(b) b.click(); }
      return true;
    }
  }
  openUnit = uid;                       // unknown lesson: show the unit, not nothing
  go("accueil");
  var t = document.querySelector("#view-accueil .unit-tile");
  if(t && t.scrollIntoView) try{ t.scrollIntoView({block:"start"}); }catch(e){}
  return true;
}
window.addEventListener("hashchange", function(){ deepLink() || go("accueil"); });

if(!deepLink()) go("accueil");
renderSendBar();
})();
