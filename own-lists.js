/* OWN LISTS — lists made by a teacher or a student, carried inside a link (?own=…).
   Loaded after data/corpus.js and before app.js. A list that arrives in a link is kept on
   this device and added to the site's lists, so that the trainer treats it like any other.
   Nothing is sent anywhere. Used by index.html (practice) and make-list.html (making a list). */
(function(){
  var C=window.CORPUS||(window.CORPUS=[]), FR=!!(C[0]&&C[0].fr), K=FR?"fr":"es";
  var UNIT=FR?"MES":"MIS", STORE="own-lists-"+K+":v1", MAX=100, LONG=140;
  var UNAME=(FR?"Mes listes":"Mis listas")+" · lists made by a teacher or a student, not by this site";
  var A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

  /* text compression, after lz-string by Pieroxy (MIT licence) */
  function squeeze(s){
    var dict={}, fresh={}, w="", enlarge=2, size=3, bits=2, out="", val=0, pos=0, H=Object.prototype.hasOwnProperty;
    function put(n,v){ for(var i=0;i<n;i++){ val=(val<<1)|(v&1); if(++pos===6){ out+=A.charAt(val); pos=0; val=0; } v>>=1; } }
    function grow(){ if(--enlarge===0){ enlarge=Math.pow(2,bits); bits++; } }
    function emit(){
      if(H.call(fresh,w)){ var c=w.charCodeAt(0);
        if(c<256){ put(bits,0); put(8,c); } else { put(bits,1); put(16,c); }
        grow(); delete fresh[w];
      } else put(bits,dict[w]);
      grow();
    }
    for(var i=0;i<s.length;i++){ var c=s.charAt(i);
      if(!H.call(dict,c)){ dict[c]=size++; fresh[c]=true; }
      if(H.call(dict,w+c)) w+=c; else { emit(); dict[w+c]=size++; w=c; } }
    if(w!=="") emit();
    put(bits,2); while(pos) put(1,0);
    return out;
  }
  function unsqueeze(str){
    var at=0, mask=32, cur=A.indexOf(str.charAt(0));
    function get(n){ var v=0,p=1; for(var i=0;i<n;i++){ if(at>=str.length) throw new Error("short"); if(cur&mask) v|=p; p<<=1; mask>>=1; if(!mask){ mask=32; at++; cur=A.indexOf(str.charAt(at)); } } return v; }
    var dict=["","",""], enlarge=4, bits=3, out="", first=get(2); if(first===2) return "";
    var w=String.fromCharCode(get(first?16:8)); dict.push(w); out=w;
    for(;;){ var c=get(bits);
      if(c===2) return out;
      if(c<2){ dict.push(String.fromCharCode(get(c?16:8))); c=dict.length-1; enlarge--; }
      if(!enlarge){ enlarge=Math.pow(2,bits); bits++; }
      var e=c<dict.length?dict[c]:(c===dict.length?w+w.charAt(0):""); if(!e) throw new Error("code");
      out+=e; dict.push(w+e.charAt(0)); enlarge--; w=e;
      if(!enlarge){ enlarge=Math.pow(2,bits); bits++; } }
  }
  /* dictionary shorthand written out: "el/la diputado/a" → el diputado, la diputada ; "to be over/behind" → to be over, to be behind */
  var FEM=FR?function(w){ return /e$/.test(w)?w:w+"e"; }:function(w){ return /o$/.test(w)?w.slice(0,-1)+"a":/a$/.test(w)?w:w.replace(/[áéíó](?=[sn]$)/,function(v){ return {"á":"a","é":"e","í":"i","ó":"o"}[v]; })+"a"; };
  function unslash(x,en){
    if(x.indexOf("/")<0||/https?:|\d\/\d|\band\/or\b/i.test(x)) return [x];
    if(!en){
      var m=/^(el|un|le)\s*\/\s*(la|una|a|l[ae])\s+(.+)$/i.exec(x), pl=/^(los|unos)\s*\/\s*(las|unas|as)\s+(.+)$/i.exec(x), rest, a1, a2;
      if(m){ a1=m[1]; a2=m[2]==="a"?(/^un$/i.test(a1)?"una":"la"):m[2]; rest=m[3]; }
      else if(pl){ a1=pl[1]; a2=pl[2]==="as"?(/^u/i.test(a1)?"unas":"las"):pl[2]; rest=pl[3]; }
      if(!rest&&/\/\s*(el|la|los|las|un|una|unos|unas|le|les|des)\s/i.test(x)) return x.split(/\s*\/\s*/);      /* el vecino/la vecina */
      var body=rest||x, one=body.replace(/\/[a-zñ]{1,4}(?=\s|$)/gi,""), two=body.replace(/([^\s\/]+)\/([a-zñ]{1,4})(?=\s|$)/gi,function(_,w,e){
        return e==="as"&&/os$/i.test(w)?w.slice(0,-2)+"as":(e==="a"||e==="e"||e==="na"||e==="ra")?FEM(w):/^[aeiou]/i.test(e)?w.replace(/[aeiou]+s?$/i,"")+e:w+e; });
      if(rest) return [a1+" "+one,a2+" "+two];
      if(one!==body) return [one,two.replace(/^(el|un|los|unos|le)\s/i,function(_,a){ return {el:"la",un:"una",los:"las",unos:"unas",le:"la"}[a.toLowerCase()]+" "; })];
    }
    var k=/^(.*?)([^\s\/]+)\/([^\s\/]+)(.*)$/.exec(x); return k&&k[4].indexOf("/")<0?[k[1]+k[2]+k[4],k[1]+k[3]+k[4]]:x.split("/");
  }
  function split(s,en){ var seen={}, L=[]; String(s==null?"":s).split(/\s*;\s*|\s+\/\s+/).forEach(function(x){ L=L.concat(unslash(x.replace(/\s+/g," ").trim(),en)); });
    return L.map(function(x){ return x.replace(/\s+/g," ").trim().slice(0,LONG); })
    .filter(function(x){ var k=x.toLowerCase(); if(!x||seen[k]) return false; seen[k]=1; return true; }); }
  function hash(s){ var h=5381; for(var i=0;i<s.length;i++) h=((h<<5)+h+s.charCodeAt(i))>>>0; return h.toString(36); }
  /* list = {i: number, t: title, w: [[target, English], …]} — alternatives separated by " ; " */
  function clean(l){
    if(!l||!Array.isArray(l.w)) return null;
    var i=String(l.i||"").replace(/\D/g,"").slice(0,6);
    var w=l.w.slice(0,MAX).map(function(r){ return Array.isArray(r)?[split(r[0]).join(" ; "),split(r[1],true).join(" ; ")]:["",""]; }).filter(function(r){ return r[0]&&r[1]; });
    if(!i||!w.length) return null;
    return {i:i, t:String(l.t||"").replace(/\s+/g," ").trim().slice(0,80)||"My list", w:w};
  }
  function encode(l){ l=clean(l); return l?squeeze(l.i+"\n"+l.t+"\n"+l.w.map(function(r){ return r[0]+"\t"+r[1]; }).join("\n")):""; }
  function decode(c){ try{ var p=unsqueeze(String(c).replace(/[^A-Za-z0-9_-]/g,"")).split("\n");
    return clean({i:p[0],t:p[1],w:p.slice(2).map(function(x){ return x.split("\t"); })}); }catch(e){ return null; } }
  function all(){ try{ var o=JSON.parse(localStorage.getItem(STORE)||"[]"); return Array.isArray(o)?o.map(clean).filter(Boolean):[]; }catch(e){ return []; } }
  function put(l){ l=clean(l); if(!l) return null; var o=all().filter(function(x){ return x.i!==l.i; }); o.unshift(l);
    try{ localStorage.setItem(STORE,JSON.stringify(o.slice(0,40))); }catch(e){} return l; }
  function drop(i){ try{ localStorage.setItem(STORE,JSON.stringify(all().filter(function(x){ return x.i!==String(i); }))); }catch(e){} }
  function link(l){ return location.origin+location.pathname.replace(/[^\/]*$/,"")+"?own="+encode(l); }
  window.OWN={K:K,FR:FR,UNIT:UNIT,MAX:MAX,split:split,encode:encode,decode:decode,all:all,put:put,drop:drop,link:link,
    newId:function(){ return String(100000+Math.floor(Math.random()*900000)); }, broken:false};

  if(window.OWN_MAKER) return;                      /* make-list.html only needs the tools above */
  var m=/[?&]own=([^&#]+)/.exec(location.search||""), arrived=null;
  if(m){
    arrived=decode(m[1]);
    if(arrived) put(arrived); else window.OWN.broken=true;
    try{ var rest=(location.search||"").replace(/[?&]own=[^&#]*/,"").replace(/^&/,"?");
      history.replaceState(null,"",location.pathname+(rest.length>1?rest:"")+(arrived?"#"+UNIT+"."+arrived.i:"")); }catch(e){}
  }
  var lists=all(); if(arrived&&!lists.some(function(x){ return x.i===arrived.i; })) lists.unshift(arrived);
  var add=[];
  lists.forEach(function(l){ var used={};
    l.w.forEach(function(r){ var f=split(r[0]), h=hash(f[0].toLowerCase()); if(used[h]) return; used[h]=1;
      var e={id:UNIT+"."+l.i+"."+h, unit:UNIT, unitName:UNAME, lesson:UNIT+"."+l.i, lessonTitle:l.t, en:split(r[1],true)}; e[K]=f; add.push(e); }); });
  if(add.length) window.CORPUS=add.concat(C);
})();
