/* Name Pond: popularity by US state.
   Data: states.json, built by tools/build_states.py from the US Social Security
   Administration's baby names by state. Loaded only when a state view opens.
   The person's state (S.where, optional) is used only to show names popular there.
   It is saved with the rest of the pond: on this device, and in their account
   if they sign in. It is never sent to analytics. */
var STPOP=(function(){
  var LIST=[["AL","Alabama"],["AK","Alaska"],["AZ","Arizona"],["AR","Arkansas"],["CA","California"],["CO","Colorado"],["CT","Connecticut"],["DE","Delaware"],["DC","District of Columbia"],["FL","Florida"],["GA","Georgia"],["HI","Hawaii"],["ID","Idaho"],["IL","Illinois"],["IN","Indiana"],["IA","Iowa"],["KS","Kansas"],["KY","Kentucky"],["LA","Louisiana"],["ME","Maine"],["MD","Maryland"],["MA","Massachusetts"],["MI","Michigan"],["MN","Minnesota"],["MS","Mississippi"],["MO","Missouri"],["MT","Montana"],["NE","Nebraska"],["NV","Nevada"],["NH","New Hampshire"],["NJ","New Jersey"],["NM","New Mexico"],["NY","New York"],["NC","North Carolina"],["ND","North Dakota"],["OH","Ohio"],["OK","Oklahoma"],["OR","Oregon"],["PA","Pennsylvania"],["RI","Rhode Island"],["SC","South Carolina"],["SD","South Dakota"],["TN","Tennessee"],["TX","Texas"],["UT","Utah"],["VT","Vermont"],["VA","Virginia"],["WA","Washington"],["WV","West Virginia"],["WI","Wisconsin"],["WY","Wyoming"]];
  var NAME={};LIST.forEach(function(s){NAME[s[0]]=s[1];});
  /* tile grid: [code,col,row] on a 12 x 8 grid, roughly where each state sits */
  var GRID=[["AK",0,0],["ME",11,0],["WI",6,1],["VT",10,1],["NH",11,1],["WA",1,2],["ID",2,2],["MT",3,2],["ND",4,2],["MN",5,2],["IL",6,2],["MI",7,2],["NY",9,2],["MA",10,2],["OR",1,3],["NV",2,3],["WY",3,3],["SD",4,3],["IA",5,3],["IN",6,3],["OH",7,3],["PA",8,3],["NJ",9,3],["CT",10,3],["RI",11,3],["CA",1,4],["UT",2,4],["CO",3,4],["NE",4,4],["MO",5,4],["KY",6,4],["WV",7,4],["VA",8,4],["MD",9,4],["DE",10,4],["AZ",2,5],["NM",3,5],["KS",4,5],["AR",5,5],["TN",6,5],["NC",7,5],["SC",8,5],["DC",9,5],["OK",4,6],["LA",5,6],["MS",6,6],["AL",7,6],["GA",8,6],["HI",0,7],["TX",4,7],["FL",9,7]];
  var BK={"1":"Top 10","2":"Top 25","3":"Top 50","4":"Top 100","5":"Top 250","6":"Top 500","7":"Top 1,000","8":"Given, but less common","0":"Fewer than 5 a year"};
  var data=null,busy=false,failed=false,waiters=[];
  function e(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c];});}
  function St(){return window.__np&&window.__np.M?window.__np.M.S:null;}
  function get(){try{var s=St();var c=s&&s.where;return c&&NAME[c]?c:"";}catch(x){return "";}}
  function set(c){var s=St();if(!s)return;s.where=c&&NAME[c]?c:"";try{window.__np.M.save();}catch(x){}}
  function name(c){return NAME[c]||"";}
  function load(cb){
    if(data){if(cb)cb(data);return;}
    if(cb)waiters.push(cb);
    if(busy)return;busy=true;failed=false;
    fetch("states.json").then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(j){
      data=j;busy=false;var w=waiters;waiters=[];w.forEach(function(f){try{f(j);}catch(x){}});refresh();
    }).catch(function(){busy=false;failed=true;waiters=[];refresh();});
  }
  /* repaint whichever views are showing state data once the file arrives */
  function refresh(){
    try{var m=document.getElementById("stmap");if(m){var k=m.getAttribute("data-k");m.outerHTML=mapHtml(k);}}catch(x){}
    try{var t=document.getElementById("trend");if(t&&window.__np&&window.__np.M&&window.__np.M.TREND)t.innerHTML=window.__np.M.TREND.html();}catch(x){}
  }
  function selectHtml(id,cur,attrs,first){
    return '<select id="'+id+'" '+(attrs||"")+'><option value="">'+e(first||"Choose a state")+'</option>'+LIST.map(function(s){return '<option value="'+s[0]+'"'+(cur===s[0]?" selected":"")+'>'+e(s[1])+'</option>';}).join("")+'</select>';
  }
  function joinAnd(a){return a.length<2?a.join(""):a.slice(0,-1).join(", ")+" and "+a[a.length-1];}
  /* the name panel's map: one rounded tile per state, shaded by the name's rank there */
  function mapHtml(key){
    key=String(key||"").toLowerCase();
    var h='<div id="stmap" class="stmap" data-k="'+e(key)+'">';
    if(!data){
      if(failed)return h+'<p class="note">Couldn’t load state data. Check your connection and open the name again.</p></div>';
      load();return h+'<p class="note">Loading state data…</p></div>';
    }
    var rec=data.nm[key];
    if(!rec)return h+'<p class="note">Not in the top 1,000 for '+(key?"its group":"")+' in any state in '+data.y[0]+'–'+data.y[1]+'.</p></div>';
    var sx=rec.charAt(0)==="f"?"girls":"boys",code=rec.slice(1),me=get(),idx={};
    data.st.forEach(function(c,i){idx[c]=code.charAt(i)||"0";});
    h+='<div class="stgrid" role="group" aria-label="Rank among '+sx+' in each state">';
    GRID.forEach(function(g){
      var b=idx[g[0]]||"0";
      h+='<button type="button" class="stt b'+b+(g[0]===me?" me":"")+'" style="grid-column:'+(g[1]+1)+';grid-row:'+(g[2]+1)+'" data-stt="'+g[0]+'" data-b="'+b+'" aria-label="'+e(NAME[g[0]])+': '+e(BK[b])+'">'+g[0]+'</button>';
    });
    h+='</div>';
    h+='<div class="stkey" aria-hidden="true"><span>Top 10</span><i class="b1"></i><i class="b2"></i><i class="b3"></i><i class="b4"></i><i class="b5"></i><i class="b6"></i><i class="b7"></i><i class="b8"></i><i class="b0"></i><span>Rare</span></div>';
    var best=data.st.map(function(c,i){return [c,code.charAt(i)];}).filter(function(x){return x[1]!=="0"&&x[1]!=="8";}).sort(function(a,b){return a[1]<b[1]?-1:a[1]>b[1]?1:0;});
    var hi=best.length?best.filter(function(x){return x[1]===best[0][1];}).map(function(x){return NAME[x[0]];}):[];
    var cap="";
    if(me)cap='<b>'+e(NAME[me])+':</b> '+e(BK[idx[me]]).toLowerCase().replace(/^top/,"top")+(idx[me]!=="0"&&idx[me]!=="8"?" for "+sx:"")+'.';
    h+='<p class="stcap" id="stcap" aria-live="polite">'+(cap||'Tap a state to see its rank.')+'</p>';
    if(hi.length)h+='<p class="note">'+(hi.length>6?'Most popular across much of the country':'Most popular in '+e(joinAnd(hi.slice(0,6))))+' ('+e(BK[best[0][1]]).toLowerCase()+' for '+sx+'). Births '+data.y[0]+'–'+data.y[1]+', US Social Security data.</p>';
    if(!me)h+='<p class="note" style="margin-top:4px"><button type="button" class="link" data-stset="1">Set your state</button> to see it highlighted.</p>';
    return h+'</div>';
  }
  /* Discover > Trending: "In your state" list */
  function on(){var s=St();return !!(get()&&s&&s.ui&&s.ui.tst==="st");}
  function segHtml(){
    var c=get();if(!c)return "";
    var s=St(),v=on()?"st":"us";
    return '<div class="seg stseg" role="tablist" aria-label="Where">'+[["us","Across the US"],["st","In "+NAME[c]]].map(function(o){return '<button type="button" role="tab" data-stseg="'+o[0]+'" aria-selected="'+(v===o[0])+'">'+e(o[1])+'</button>';}).join("")+'</div>';
  }
  function topHtml(grpOK,blockedFn,chipHtml,mcat,pm){
    var c=get();
    if(!data){if(failed)return '<p class="note">Couldn’t load state data. Check your connection and try again.</p>';load();return '<p class="note">Loading names popular in '+e(NAME[c])+'…</p>';}
    var t=data.top[c]||{f:[],m:[]},h='<p class="tsrc"><b>Popular in '+e(NAME[c])+'.</b> The names given most to babies born there in '+data.y[0]+'–'+data.y[1]+', from US Social Security data. Change your state in Settings.</p>';
    [["f","Girls"],["m","Boys"]].forEach(function(g){
      var rows=t[g[0]].map(function(n,i){var p=(pm||{})[n.toLowerCase()]||{name:n,key:n.toLowerCase(),cat:g[0]};return {p:p,r:i+1};}).filter(function(o){return grpOK(o.p,mcat)&&!blockedFn(o.p);});
      if(!rows.length)return;
      h+='<h3 aria-level="3" class="sth">'+g[1]+'</h3><div class="tlist">'+rows.slice(0,25).map(function(o){return '<div class="trow"><span class="tr">'+o.r+'</span>'+chipHtml(o.p)+'<span class="tc">#'+o.r+' in '+e(c)+'</span></div>';}).join("")+'</div>';
    });
    return h;
  }
  function askHtml(){
    if(get())return "";
    return '<div class="stask"><label for="stPick"><b>Popular in your state</b><small>Pick your state to see the names given most there. It’s only used for this.</small></label>'+selectHtml("stPick","",'data-stpick="1"')+'</div>';
  }
  /* first-time setup step */
  function onbHtml(cur){
    return '<h2>Where do you live?</h2><p class="lead">Optional. We only use your state to show you names that are popular there.</p>'+
      '<label class="ol" for="oWhere">Your state</label>'+selectHtml("oWhere",cur||"",'data-i="where" class="osel"',"Skip this")+
      '<p class="trust">You can change or clear it any time in Settings.</p>';
  }
  /* settings row */
  function settingsHtml(row){
    var c=get();
    return '<h3 aria-level="2">Your state</h3>'+row("Popular names near you",c?"Showing names popular in "+e(NAME[c])+". Only used for this.":"Optional. Only used to show names popular in your state.",selectHtml("sWhere",c,'data-swhere="1" aria-label="Your state"',"Not set"))+(c?'<p class="sline"><button type="button" class="link" data-stclr="1">Clear my state</button></p>':"");
  }
  /* taps and picks, delegated so the host views don't need to know about them */
  document.addEventListener("click",function(ev){
    var t=ev.target.closest&&ev.target.closest("[data-stt]");
    if(t){var cap=document.getElementById("stcap"),b=t.getAttribute("data-b"),m=document.getElementById("stmap"),rec=data&&m?data.nm[m.getAttribute("data-k")]:null,sx=rec&&rec.charAt(0)==="f"?"girls":"boys";
      Array.prototype.forEach.call(document.querySelectorAll(".stt.on"),function(x){x.classList.remove("on");});t.classList.add("on");
      if(cap)cap.innerHTML='<b>'+e(NAME[t.getAttribute("data-stt")])+':</b> '+e(BK[b]).toLowerCase()+(b!=="0"&&b!=="8"?" for "+sx:"")+'.';return;}
    var sg=ev.target.closest&&ev.target.closest("[data-stseg]");
    if(sg){var s=St();if(s){s.ui=s.ui||{};s.ui.tst=sg.getAttribute("data-stseg");try{window.__np.M.save();}catch(x){}}refresh();return;}
    var cl=ev.target.closest&&ev.target.closest("[data-stclr]");
    if(cl){set("");try{window.renderSettings();}catch(x){}refresh();return;}
    var ss=ev.target.closest&&ev.target.closest("[data-stset]");
    if(ss){try{window.__np.M.openSettings();setTimeout(function(){var q=document.getElementById("sWhere");if(q){q.scrollIntoView({block:"center"});q.focus();}},120);}catch(x){}return;}
  });
  document.addEventListener("change",function(ev){
    var t=ev.target;if(!t||!t.getAttribute)return;
    if(t.getAttribute("data-swhere")){set(t.value);try{window.renderSettings();}catch(x){}refresh();return;}
    if(t.getAttribute("data-stpick")){set(t.value);var s=St();if(s&&t.value){s.ui=s.ui||{};s.ui.tst="st";try{window.__np.M.save();}catch(x){}}refresh();return;}
  });
  return {LIST:LIST,name:name,get:get,set:set,load:load,mapHtml:mapHtml,on:on,segHtml:segHtml,topHtml:topHtml,askHtml:askHtml,onbHtml:onbHtml,settingsHtml:settingsHtml,refresh:refresh,get data(){return data;}};
})();
