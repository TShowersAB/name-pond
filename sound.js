/* Name Pond sound: a cozy seasonal soundtrack and small action tones.
   Everything is synthesized in the browser with Web Audio, so there are no audio files,
   no samples and nothing to license. The four tunes are original compositions written
   for Name Pond in the style of old-school MIDI game music: a plucked harp, a soft lead
   (flute, whistle, reed or music box), warm strings and a gentle bass.

   Rules this follows:
   - Nothing makes a sound until the person taps or presses a key (browser autoplay rules).
   - Audio pauses when the tab or app is in the background and picks up when it comes back.
   - Settings are kept on this device only (localStorage "namepond.sound").
   - Public API: window.SND (see the bottom of this file). */
(function(){
  "use strict";
  var KEY="namepond.sound";
  /* music default is 35% on the slider. The slider is squared, so that plays at about 75%
     of the first release's 40% (Trae's ask, 2026-12-20) */
  var DEF={music:true,mvol:.35,sfx:true,svol:.6};
  var cfg=load();
  function load(){
    var o={};try{o=JSON.parse(localStorage.getItem(KEY)||"{}")||{};}catch(e){o={};}
    return {
      music:typeof o.music==="boolean"?o.music:DEF.music,
      // anyone still on the first release's untouched default moves to the new, quieter one
      mvol:num(!o.v&&o.mvol===.4?DEF.mvol:o.mvol,DEF.mvol),
      sfx:typeof o.sfx==="boolean"?o.sfx:DEF.sfx,
      svol:num(o.svol,DEF.svol)
    };
  }
  function num(v,d){v=+v;return isFinite(v)?Math.max(0,Math.min(1,v)):d;}
  function store(){try{localStorage.setItem(KEY,JSON.stringify({v:2,music:cfg.music,mvol:cfg.mvol,sfx:cfg.sfx,svol:cfg.svol}));}catch(e){}}

  /* ---------- music theory helpers ---------- */
  var NOTE={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
  // "F#5" -> MIDI number (C4 = 60)
  function midi(s){
    var m=/^([A-G])([#b]?)(-?\d)$/.exec(s);if(!m)return null;
    return 12*(+m[3]+1)+NOTE[m[1]]+(m[2]==="#"?1:m[2]==="b"?-1:0);
  }
  function hz(m){return 440*Math.pow(2,(m-69)/12);}
  // "Em", "D7", "Cmaj7", "F#m" -> pitch classes, root first
  function chord(name){
    var m=/^([A-G][#b]?)(maj7|m7|m|7|sus4|sus2)?$/.exec(name);if(!m)return [0,4,7];
    var r=midi(m[1]+"0")%12,q=m[2]||"",iv=q==="m"?[0,3,7]:q==="7"?[0,4,7,10]:q==="m7"?[0,3,7,10]:q==="maj7"?[0,4,7,11]:q==="sus4"?[0,5,7]:q==="sus2"?[0,2,7]:[0,4,7];
    return iv.map(function(i){return r+i;});
  }
  // arpeggio ladder from a chord: root, 5th, octave, 3rd, 5th... starting around `base`
  function ladder(ch,base){
    var r=ch[0]%12,lo=base+((r-base%12+12)%12);
    var out=[lo,lo+(ch[2]-ch[0]),lo+12,lo+12+(ch[1]-ch[0]),lo+12+(ch[2]-ch[0]),lo+24];
    if(ch[3]!=null)out[5]=lo+12+(ch[3]-ch[0]);
    return out;
  }
  // close voicing for a held pad, around `base`
  function voicing(ch,base){
    return ch.map(function(pc){var n=base+((pc-base%12+12)%12);return n;}).sort(function(a,b){return a-b;});
  }
  // "D5:2 G5:2 -:2" -> [[midi|null, eighths], ...]
  function mel(s){
    return s.trim().split(/\s+/).map(function(t){var p=t.split(":");return [p[0]==="-"?null:midi(p[0]),+p[1]||1];});
  }

  /* ---------- the four seasonal tunes (original) ----------
     Each tune has sections of 8 bars. "lead" names the instrument for the tune;
     a section can swap it (e.g. the harp takes the tune the second time round)
     or shift it an octave. Accompaniment comes from the chords and a pattern. */
  var TUNES={
    spring:{
      title:"Meadow Thaw",bpm:96,beats:8,
      lead:"flute",acc:"harp",accPat:[0,2,3,4,3,2,1,2],bassOn:[0,4],bassInst:"pizz",pad:.5,perc:"shaker",
      sec:{
        I:{ch:"G G",m:""},
        A:{ch:"G Em C D G Em D7 G",
           m:"D5:2 G5:2 A5:2 B5:2 | G5:4 E5:2 D5:2 | E5:2 G5:2 E5:2 C5:2 | D5:6 -:2 | D5:2 G5:2 A5:2 B5:2 | D6:3 B5:1 G5:4 | A5:2 C6:2 B5:2 A5:2 | G5:6 -:2"},
        B:{ch:"C D Bm Em C D D7 G",
           m:"E5:2 G5:2 C6:4 | B5:2 A5:2 F#5:4 | F#5:2 B5:2 D6:4 | B5:3 A5:1 G5:4 | E5:2 G5:2 C6:3 B5:1 | A5:2 F#5:2 D5:4 | E5:2 A5:2 F#5:2 C6:2 | B5:2 A5:2 G5:4"}
      },
      form:["I","A","B",{s:"A",lead:"bell",oct:0},"B",{s:"A",lead:"flute"}]
    },
    summer:{
      title:"Sunlit Shallows",bpm:104,beats:8,
      lead:"whistle",acc:"lute",accPat:"strum",strumOn:[0,3,4,6],bassOn:[0,4,6],bassInst:"bass",pad:0,perc:"drum",
      sec:{
        I:{ch:"D C",m:""},
        A:{ch:"D C G D D C G D",
           m:"A4:2 D5:2 F#5:2 A5:2 | G5:3 E5:1 C5:4 | D5:2 G5:2 B5:2 A5:2 | F#5:6 -:2 | A5:2 F#5:2 D5:2 F#5:2 | G5:2 E5:2 C5:2 E5:2 | D5:2 G5:2 E5:2 C#5:2 | D5:6 -:2"},
        B:{ch:"Bm G D A Bm G A D",
           m:"F#5:2 D5:2 B4:4 | D5:2 G5:2 B5:4 | A5:3 F#5:1 D5:4 | E5:2 A5:2 C#6:4 | D6:2 C#6:2 B5:4 | B5:2 A5:2 G5:4 | E5:2 G5:2 A5:2 C#5:2 | D5:8"}
      },
      form:["I","A","B",{s:"A",lead:"harp",oct:0},"B","A"]
    },
    autumn:{
      title:"Harvest Lantern",bpm:88,beats:6,
      lead:"reed",acc:"harp",accPat:[0,2,3,4,3,2],bassOn:[0],bassInst:"bass",pad:.7,perc:"",
      sec:{
        I:{ch:"Am Am",m:""},
        A:{ch:"Am G D Am C G D Am",
           m:"E5:2 A5:2 B5:2 | C6:3 B5:1 A5:2 | F#5:2 A5:2 D5:2 | E5:6 | G5:2 E5:2 C5:2 | D5:2 G5:2 B5:2 | A5:3 G5:1 F#5:2 | A5:4 -:2"},
        B:{ch:"F C G Am F C E Am",
           m:"A5:2 C6:2 A5:2 | G5:4 E5:2 | D5:2 G5:2 B5:2 | C6:3 B5:1 A5:2 | F5:2 A5:2 C6:2 | C6:2 G5:2 E5:2 | E5:2 G#5:2 B5:2 | A5:6"}
      },
      form:["I","A","B",{s:"A",lead:"harp",oct:-1},"B","A"]
    },
    winter:{
      title:"Hearth Snow",bpm:72,beats:6,
      lead:"bell",acc:"harp",accPat:[0,-1,2,-1,3,-1],bassOn:[0],bassInst:"bass",pad:.9,perc:"sleigh",
      sec:{
        I:{ch:"Em C",m:""},
        A:{ch:"Em C G D Em C B7 Em",
           m:"G5:2 B5:2 E6:2 | C6:4 B5:2 | D6:2 B5:2 G5:2 | A5:6 | G5:2 B5:2 E6:2 | G6:3 F#6:1 E6:2 | F#5:2 A5:2 D#6:2 | E6:6"},
        B:{ch:"Am D G Em Am D B7 Em",
           m:"A5:2 C6:2 E6:2 | D6:4 F#5:2 | G5:2 B5:2 D6:2 | B5:6 | E6:3 D6:1 C6:2 | D6:2 C6:2 A5:2 | B5:2 A5:2 F#5:2 | E5:6"}
      },
      form:["I","A","B",{s:"A",lead:"flute",oct:-1},"B","A"]
    }
  };

  // turn a tune into a flat list of timed notes, in eighth notes from the start of the loop
  function compile(t){
    var ev=[],pos=0,B=t.beats;
    t.form.forEach(function(f){
      if(typeof f==="string")f={s:f};
      var sec=t.sec[f.s],chs=sec.ch.split(/\s+/),lead=f.lead||t.lead,oct=(f.oct||0)*12;
      var bars=sec.m?sec.m.split("|").map(mel):[];
      chs.forEach(function(cn,bi){
        var ch=chord(cn),t0=pos+bi*B;
        // lead
        var b=bars[bi]||[],x=0;
        b.forEach(function(n){if(n[0]!=null)ev.push({t:t0+x,i:lead,m:n[0]+oct,d:n[1],v:.55});x+=n[1];});
        // accompaniment
        if(t.accPat==="strum"){
          var vc=voicing(ch,55);
          t.strumOn.forEach(function(s,k){vc.forEach(function(m,j){ev.push({t:t0+s,o:j*.018,i:t.acc,m:m,d:2,v:k===0?.32:.22});});});
        }else{
          var lad=ladder(ch,f.s==="I"||lead==="harp"?43:48);
          t.accPat.forEach(function(k,s){if(k>=0)ev.push({t:t0+s,i:lead==="harp"&&t.acc==="harp"?"harpSoft":t.acc,m:lad[k],d:2,v:.26});});
        }
        // bass
        t.bassOn.forEach(function(s,k){ev.push({t:t0+s,i:t.bassInst,m:36+((ch[k===2?2:0]-36)%12+12)%12,d:s===0?3:2,v:.4});});
        // pad
        if(t.pad)ev.push({t:t0,i:"pad",chord:voicing(ch,52),d:B,v:.13*t.pad});
        // percussion (left out at night)
        if(t.perc==="shaker")for(var s=1;s<B;s+=2)ev.push({t:t0+s,i:"shaker",d:1,v:.08,night:0});
        if(t.perc==="drum"){ev.push({t:t0,i:"drum",d:1,v:.3,night:0});ev.push({t:t0+4,i:"drum",d:1,v:.22,night:0});for(var s2=1;s2<B;s2+=2)ev.push({t:t0+s2,i:"shaker",d:1,v:.06,night:0});}
        if(t.perc==="sleigh"&&bi%4===3)ev.push({t:t0+3,i:"sleigh",d:2,v:.08});
      });
      pos+=chs.length*B;
    });
    ev.sort(function(a,b){return a.t-b.t||(a.o||0)-(b.o||0);});
    return {ev:ev,len:pos};
  }

  /* ---------- audio graph ---------- */
  var AC=window.AudioContext||window.webkitAudioContext;
  var ctx=null,master,musicBus,sfxBus,verb,verbIn,noise=null,duckG;
  function graph(){
    if(ctx||!AC)return ctx;
    var c;try{c=new AC({latencyHint:"playback"});}catch(e){try{c=new AC();}catch(e2){return null;}}
    build(c);applyVol(true);
    return ctx;
  }
  function build(c){
    ctx=c;
    master=ctx.createDynamicsCompressor();
    try{master.threshold.value=-14;master.ratio.value=3;master.attack.value=.01;master.release.value=.25;}catch(e){}
    master.connect(ctx.destination);
    verb=ctx.createConvolver();verb.buffer=impulse(2.4);
    var verbOut=ctx.createGain();verbOut.gain.value=.9;verb.connect(verbOut);verbOut.connect(master);
    musicBus=ctx.createGain();duckG=ctx.createGain();musicBus.connect(duckG);duckG.connect(master);
    sfxBus=ctx.createGain();sfxBus.connect(master);
    verbIn={music:send(duckG,.32),sfx:send(sfxBus,.18)};
    noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
    var d=noise.getChannelData(0);for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  }
  /* Render a tune (or a list of action tones) to an AudioBuffer offline, at the given
     slider volume. Used by the tests and to make listening previews; never runs in the app. */
  function render(what,secs,vol){
    var OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!OAC)return Promise.reject(new Error("no OfflineAudioContext"));
    var saved=[ctx,master,musicBus,sfxBus,verb,verbIn,noise,duckG];
    var oc=new OAC(2,Math.ceil(44100*secs),44100);
    build(oc);vol=vol==null?.4:vol;musicBus.gain.value=vol*vol*.9;sfxBus.gain.value=vol*vol*1.1;
    try{
      if(TUNES[what]){
        var c=compile(TUNES[what]),sec=60/TUNES[what].bpm/2,g=oc.createGain();g.connect(musicBus);
        for(var loop=0;loop*c.len*sec<secs;loop++)c.ev.forEach(function(e){var at=(loop*c.len+e.t)*sec+(e.o||0)+.05;if(at<secs)play(e.i,at,e.m,e.d*sec,e.v,g,e.chord?e.chord.map(hz):null);});
      }else (Array.isArray(what)?what:[what]).forEach(function(n,k){if(FX[n])FX[n](.05+k*1.5);});
    }finally{ctx=saved[0];master=saved[1];musicBus=saved[2];sfxBus=saved[3];verb=saved[4];verbIn=saved[5];noise=saved[6];duckG=saved[7];}
    return oc.startRendering();
  }
  function send(from,amt){var g=ctx.createGain();g.gain.value=amt;from.connect(g);g.connect(verb);return g;}
  function impulse(sec){
    var n=Math.floor(ctx.sampleRate*sec),b=ctx.createBuffer(2,n,ctx.sampleRate);
    for(var c=0;c<2;c++){var d=b.getChannelData(c);for(var i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3.2);}
    return b;
  }
  // volume slider is 0..1; ears hear it as roughly squared
  function mGain(){return cfg.music?cfg.mvol*cfg.mvol*.9:0;}
  function sGain(){return cfg.sfx?cfg.svol*cfg.svol*1.1:0;}
  function applyVol(now){
    if(!ctx)return;var t=ctx.currentTime;
    [[musicBus,mGain()],[sfxBus,sGain()]].forEach(function(p){
      var g=p[0].gain;try{g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(p[1],t+(now?.01:.25));}catch(e){g.value=p[1];}
    });
  }

  /* ---------- instruments ---------- */
  function env(g,t,a,peak,hold,rel){
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);
    if(hold>0)g.gain.setValueAtTime(peak,t+a+hold);
    g.gain.exponentialRampToValueAtTime(.0001,t+a+Math.max(hold,0)+rel);
    return t+a+Math.max(hold,0)+rel+.05;
  }
  function osc(type,f,t,end,dest,detune){var o=ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);if(detune)o.detune.value=detune;o.connect(dest);o.start(t);o.stop(end);return o;}
  function lp(f,q,dest){var x=ctx.createBiquadFilter();x.type="lowpass";x.frequency.value=f;x.Q.value=q||.7;x.connect(dest);return x;}
  function vib(o,t,rate,depth){var l=ctx.createOscillator(),g=ctx.createGain();l.frequency.value=rate;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(depth,t+.35);l.connect(g);g.connect(o.detune);l.start(t);return l;}
  var INST={
    harp:function(t,f,dur,v,out){var g=ctx.createGain();g.connect(out);var fl=lp(3800,.8,g);fl.frequency.setValueAtTime(4200,t);fl.frequency.exponentialRampToValueAtTime(1100,t+.6);var e=env(g,t,.004,v,0,1.6);osc("triangle",f,t,e,fl);var g2=ctx.createGain();g2.gain.value=.22;g2.connect(fl);osc("sine",f*2,t,e,g2);},
    harpSoft:function(t,f,dur,v,out){INST.harp(t,f,dur,v*.75,out);},
    pizz:function(t,f,dur,v,out){var g=ctx.createGain();g.connect(out);var e=env(g,t,.004,v,0,.35);osc("triangle",f,t,e,lp(1400,1,g));},
    lute:function(t,f,dur,v,out){var g=ctx.createGain();g.connect(out);var fl=lp(2400,1.2,g);fl.frequency.setValueAtTime(2600,t);fl.frequency.exponentialRampToValueAtTime(700,t+.4);var e=env(g,t,.003,v*.7,0,.9);osc("sawtooth",f,t,e,fl);},
    bass:function(t,f,dur,v,out){var g=ctx.createGain();g.connect(out);var e=env(g,t,.01,v,dur*.5,.5);osc("triangle",f,t,e,lp(900,.7,g));osc("sine",f,t,e,g);},
    flute:function(t,f,dur,v,out){var g=ctx.createGain();g.connect(out);var e=env(g,t,.06,v*.8,Math.max(.05,dur-.12),.22);var o=osc("sine",f,t,e,g);var g2=ctx.createGain();g2.gain.value=.25;g2.connect(g);var o2=osc("triangle",f,t,e,g2);var l=vib(o,t,5.2,9);l.stop(e);var l2=vib(o2,t,5.2,9);l2.stop(e);},
    whistle:function(t,f,dur,v,out){var g=ctx.createGain();g.connect(out);var e=env(g,t,.03,v*.42,Math.max(.05,dur-.08),.16);var o=osc("square",f,t,e,lp(1700,.6,g));var l=vib(o,t,5.6,7);l.stop(e);var g2=ctx.createGain();g2.gain.value=.9;g2.connect(g);osc("sine",f,t,e,g2);},
    reed:function(t,f,dur,v,out){var g=ctx.createGain();g.connect(out);var e=env(g,t,.05,v*.42,Math.max(.05,dur-.1),.2);var bp=ctx.createBiquadFilter();bp.type="bandpass";bp.frequency.value=1300;bp.Q.value=1.1;bp.connect(lp(2600,.7,g));var o=osc("sawtooth",f,t,e,bp);var l=vib(o,t,4.8,8);l.stop(e);var g2=ctx.createGain();g2.gain.value=.5;g2.connect(g);osc("sine",f,t,e,g2);},
    bell:function(t,f,dur,v,out){var g=ctx.createGain();g.connect(out);var e=env(g,t,.003,v*.8,0,2.2);osc("sine",f,t,e,g);var g2=ctx.createGain();g2.connect(out);var e2=env(g2,t,.002,v*.18,0,.5);osc("sine",f*4,t,e2,g2);var g3=ctx.createGain();g3.connect(out);var e3=env(g3,t,.002,v*.12,0,1);osc("sine",f*2.01,t,e3,g3);},
    pad:function(t,f,dur,v,out,notes){var g=ctx.createGain();g.connect(out);var e=env(g,t,.7,v,Math.max(.1,dur-.7),.9);var fl=lp(950,.6,g);(notes||[f]).forEach(function(fr){osc("sawtooth",fr,t,e,fl,-7);osc("sawtooth",fr,t,e,fl,7);});},
    /* a soft, warm choral "ahh": detuned voices with slow vibrato run through vowel formants (about 800, 1150, 2900 Hz),
       gentle attack, no harsh highs. Used for the "pick moment" when a name is kept or loved. */
    choir:function(t,f,dur,v,out,notes){
      var g=ctx.createGain();g.connect(out);var hold=Math.max(.05,dur-.4),e=env(g,t,.4,v,hold,.9);
      var top=lp(4200,.5,g),F=[[800,1,5],[1150,.6,6],[2900,.2,8]];
      var src=ctx.createGain();src.gain.value=.55;
      F.forEach(function(x){var b=ctx.createBiquadFilter();b.type="bandpass";b.frequency.value=x[0];b.Q.value=x[2];var gg=ctx.createGain();gg.gain.value=x[1];src.connect(b);b.connect(gg);gg.connect(top);});
      var body=ctx.createGain();body.gain.value=.22;body.connect(top);
      (notes||[f]).forEach(function(fr,i){
        [-8,8].forEach(function(dt){var o=osc("sawtooth",fr,t,e,src,dt);var l=vib(o,t+.2,5+i*.27,14);l.stop(e);});
        var o2=osc("sine",fr,t,e,body);var l2=vib(o2,t+.2,5+i*.27,8);l2.stop(e);
      });
    },
    drum:function(t,f,dur,v,out){var g=ctx.createGain();g.connect(out);var e=env(g,t,.004,v,0,.28);var o=osc("sine",120,t,e,g);o.frequency.exponentialRampToValueAtTime(52,t+.16);},
    shaker:function(t,f,dur,v,out){var g=ctx.createGain();g.connect(out);var e=env(g,t,.008,v,0,.07);var s=ctx.createBufferSource();s.buffer=noise;var hp=ctx.createBiquadFilter();hp.type="highpass";hp.frequency.value=6500;s.connect(hp);hp.connect(g);s.start(t,Math.random()*.5);s.stop(e);},
    sleigh:function(t,f,dur,v,out){for(var k=0;k<4;k++){INST.bell(t+k*.09,hz(96+[0,4,7,12][k]),.2,v*.7,out);}}
  };
  function play(name,t,m,dur,v,out,notes){
    try{var fn=INST[name];if(fn)fn(t,m!=null?hz(m):0,dur,v,out,notes);}catch(e){}
  }

  /* ---------- music player (look-ahead scheduler) ---------- */
  var cur=null,timer=null,season="spring",cache={};
  function isNight(){try{return document.documentElement.classList.contains("nt");}catch(e){return false;}}
  function startTrack(name,fadeIn){
    if(!ctx)return;
    var tune=TUNES[name]||TUNES.spring,c=cache[name]||(cache[name]=compile(tune));
    var g=ctx.createGain();g.connect(musicBus);
    var t=ctx.currentTime+.1;
    g.gain.setValueAtTime(fadeIn?0:1,t);if(fadeIn)g.gain.linearRampToValueAtTime(1,t+2.5);
    cur={name:name,tune:tune,c:c,g:g,start:t,idx:0,loop:0,sec:60/tune.bpm/2};
    if(!timer)timer=setInterval(tick,60);
    tick();
  }
  function stopTrack(fade){
    if(!cur||!ctx){cur=null;return;}
    var g=cur.g,t=ctx.currentTime;
    try{g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(g.gain.value,t);g.gain.linearRampToValueAtTime(0,t+(fade||.4));}catch(e){}
    setTimeout(function(){try{g.disconnect();}catch(e){}},(fade||.4)*1000+3000);
    cur=null;
  }
  function tick(){
    if(!cur||!ctx){clearInterval(timer);timer=null;return;}
    if(ctx.state!=="running")return;
    var ahead=ctx.currentTime+.35,c=cur.c,sec=cur.sec,night=isNight();
    // after a long stall (tab throttled), skip forward instead of playing a pile of notes at once
    var loopStart=cur.start+cur.loop*c.len*sec;
    if(cur.idx<c.ev.length&&loopStart+c.ev[cur.idx].t*sec<ctx.currentTime-.5){
      var nowE=(ctx.currentTime-loopStart)/sec;while(cur.idx<c.ev.length&&c.ev[cur.idx].t<nowE)cur.idx++;
    }
    while(true){
      if(cur.idx>=c.ev.length){cur.idx=0;cur.loop++;loopStart=cur.start+cur.loop*c.len*sec;if(loopStart>ahead)break;continue;}
      var e=c.ev[cur.idx],at=loopStart+e.t*sec+(e.o||0);
      if(at>ahead)break;
      cur.idx++;
      if(at<ctx.currentTime-.05)continue;
      if(night&&e.night===0)continue;
      play(e.i,at,e.m,e.d*sec,e.v*(night?.85:1),cur.g,e.chord?e.chord.map(hz):null);
    }
  }
  function wantMusic(){return cfg.music&&cfg.mvol>0&&!hidden;}
  function refresh(){
    if(!ctx)return;
    if(wantMusic()){if(!cur)startTrack(season,true);else if(cur.name!==season){stopTrack(2.5);startTrack(season,true);}}
    else if(cur)stopTrack(.4);
    var need=wantMusic()||(cfg.sfx&&cfg.svol>0);
    if(hidden||!need){if(ctx.state==="running")ctx.suspend().catch(function(){});}
    else if(ctx.state!=="running"&&unlocked)ctx.resume().catch(function(){});
  }

  /* ---------- action tones ---------- */
  function seq(list,inst,v,gap,t0){list.forEach(function(n,k){play(inst,t0+k*gap,typeof n==="string"?midi(n):n,.3,v,sfxBus);});}
  function plop(t,f0,f1,v,len){var g=ctx.createGain();g.connect(sfxBus);var e=env(g,t,.004,v,0,len||.16);var o=osc("sine",f0,t,e,g);o.frequency.exponentialRampToValueAtTime(f1,t+(len||.16)*.8);}
  // choir chord in the key of the current season's tune (a minor tune uses its relative major). amt 1 = full, .5 = lighter.
  function choirAt(t,amt){
    var tune=TUNES[season]||TUNES.spring,first=(tune.sec.A&&tune.sec.A.ch||"G").split(/\s+/)[0],m=/^([A-G][#b]?)(m)?/.exec(first)||[0,"G"];
    var pc=midi(m[1]+"0")%12;if(m[2]==="m")pc=(pc+3)%12;
    var r=55+((pc-55)%12+12)%12,full=amt>=1,ns=full?[r,r+7,r+12,r+16,r+19]:[r+7,r+12,r+16];
    play("choir",t,null,full?1.35:.8,(full?.42:.3),sfxBus,ns.map(hz));
  }
  var FX={
    tap:function(t){plop(t,700,1100,.12,.09);},
    like:function(t){seq(["E6","B6"],"harp",.32,.075,t);},
    unlike:function(t){seq(["B5"],"harp",.18,0,t);},
    keep:function(t){choirAt(t,1);seq(["C6","E6","G6"],"bell",.14,.09,t+.25);play("harp",t,midi("C5"),.4,.18,sfxBus);},
    keepLite:function(t){choirAt(t,.5);seq(["E6","G6"],"bell",.16,.08,t+.1);},
    unkeep:function(t){seq(["G5","E5"],"harp",.18,.08,t);},
    love:function(t){choirAt(t,1);seq(["G5","B5","D6","G6"],"harp",.22,.055,t+.05);play("bell",t+.3,midi("B6"),.5,.14,sfxBus);},
    loveLite:function(t){choirAt(t,.5);seq(["B5","D6"],"harp",.2,.07,t+.05);},
    pass:function(t){plop(t,520,170,.28,.17);},
    add:function(t){plop(t,260,640,.22,.13);play("bell",t+.08,midi("G6"),.3,.2,sfxBus);},
    remove:function(t){plop(t,420,120,.26,.2);},
    match:function(t){seq(["C5","E5","G5","C6","E6"],"harp",.3,.06,t);seq(["G6","C7"],"bell",.24,.16,t+.32);play("pad",t+.1,null,1.1,.08,sfxBus,[hz(60),hz(64),hz(67),hz(72)]);},
    checkin:function(t){seq(["E6","B5"],"bell",.24,.22,t);},
    chosen:function(t){seq(["C5","E5","G5","C6","E6","G6","C7"],"harp",.28,.07,t);seq(["E6","G6","C7"],"bell",.22,.2,t+.5);play("pad",t+.15,null,2,.1,sfxBus,[hz(48),hz(60),hz(64),hz(67),hz(72)]);},
    test:function(t){seq(["G5","D6"],"bell",.25,.12,t);}
  };
  var lastFx={};
  function fx(name){
    if(!cfg.sfx||cfg.svol<=0||!FX[name])return false;
    if(!ctx||!unlocked||hidden||ctx.state!=="running")return false;
    var now=ctx.currentTime;if(lastFx[name]&&now-lastFx[name]<.06)return false;lastFx[name]=now;
    try{FX[name](now+.01);}catch(e){return false;}
    return true;
  }

  /* ---------- unlock on first gesture, pause in background ---------- */
  var unlocked=false,hidden=!!document.hidden;
  function unlock(){
    if(!graph())return;
    try{if(navigator.audioSession)navigator.audioSession.type="ambient";}catch(e){}
    // older iOS only lets audio start inside a tap, and wants something played right then
    try{var b=ctx.createBuffer(1,1,22050),s=ctx.createBufferSource();s.buffer=b;s.connect(ctx.destination);s.start(0);}catch(e){}
    var p=ctx.resume();unlocked=true;
    if(p&&p.then)p.then(refresh,function(){});else refresh();
    if(ctx.state==="running")refresh();
  }
  function gesture(){if(!unlocked)unlock();else if(ctx&&ctx.state!=="running"&&!hidden&&(wantMusic()||(cfg.sfx&&cfg.svol>0)))unlock();}
  ["pointerdown","touchend","keydown","click"].forEach(function(n){document.addEventListener(n,gesture,{capture:true,passive:true});});
  function setHidden(h){hidden=!!h;if(ctx)refresh();}
  document.addEventListener("visibilitychange",function(){setHidden(document.hidden);});
  window.addEventListener("pagehide",function(){setHidden(true);});
  window.addEventListener("pageshow",function(){setHidden(document.hidden);});
  // the iPhone app: follow the app going to the background and back too
  try{var APP=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;if(APP&&APP.addListener)APP.addListener("appStateChange",function(s){setHidden(!(s&&s.isActive));});}catch(e){}

  // season comes from the scene (html[data-season]), which also honours ?season= previews
  function readSeason(){var s=document.documentElement.getAttribute("data-season");return TUNES[s]?s:"spring";}
  season=readSeason();
  try{new MutationObserver(function(){var s=readSeason();if(s!==season){season=s;refresh();}}).observe(document.documentElement,{attributes:true,attributeFilter:["data-season"]});}catch(e){}

  // quieten the music while a name is read out loud
  var duckT;
  function duck(sec){
    if(!ctx||!duckG)return;var t=ctx.currentTime,g=duckG.gain;
    try{g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(.3,t+.15);g.setValueAtTime(.3,t+(sec||2.5));g.linearRampToValueAtTime(1,t+(sec||2.5)+.6);}catch(e){}
  }

  window.SND={
    fx:fx,duck:duck,
    get:function(){return {music:cfg.music,mvol:cfg.mvol,sfx:cfg.sfx,svol:cfg.svol};},
    set:function(o){o=o||{};
      if("music" in o)cfg.music=!!o.music;if("sfx" in o)cfg.sfx=!!o.sfx;
      if("mvol" in o)cfg.mvol=num(o.mvol,cfg.mvol);if("svol" in o)cfg.svol=num(o.svol,cfg.svol);
      store();applyVol();refresh();
    },
    toggleMusic:function(){window.SND.set({music:!cfg.music});return cfg.music;},
    track:function(){var t=TUNES[season];return {season:season,title:t.title};},
    tunes:function(){var o={};Object.keys(TUNES).forEach(function(k){var c=cache[k]||(cache[k]=compile(TUNES[k]));o[k]={title:TUNES[k].title,bpm:TUNES[k].bpm,notes:c.ev.length,seconds:c.len*60/TUNES[k].bpm/2};});return o;},
    state:function(){return {ctx:ctx?ctx.state:"none",unlocked:unlocked,hidden:hidden,playing:cur?cur.name:"",season:season};},
    _midi:midi,_chord:chord,_render:render,_compile:function(k){return compile(TUNES[k]);}
  };
})();
