/* Dar — settings shared by every home-screen style, and the style switch. */
(function(){
"use strict";
const K="darshared",KEYS=["city","fmt","asr","hadj","idle","pins","recent"];
window.DarShared={
  STYLES:[["cinema","Cinéma","سينما"],["iphone","iPhone / Apple TV","آيفون"],["vif","Couleurs vives","ألوان حيّة"],["tunisie","Tunisie (arabe)","تونسي"]],
  load(S){try{const o=JSON.parse(localStorage.getItem(K)||"{}");for(const k of KEYS)if(k in o)S[k]=o[k]}catch(e){}return S},
  save(S){try{const o={};for(const k of KEYS)if(k in S)o[k]=S[k];localStorage.setItem(K,JSON.stringify(o))}catch(e){}},
  style(){try{return localStorage.getItem("darstyle")||"cinema"}catch(e){return"cinema"}},
  styleName(ar){const s=this.style(),x=this.STYLES.find(y=>y[0]===s)||this.STYLES[0];return ar?x[2]:x[1]},
  go(st){try{localStorage.setItem("darstyle",st)}catch(e){}location.replace(st+".html"+location.hash)}
};
})();
