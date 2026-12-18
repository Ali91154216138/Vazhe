/* A single HTML media element is live at a time. #t gives Chrome a native
   time interval. Independent clock checks keep pauses and replays in it too. */
(() => {
  'use strict';
  class Clip {
    constructor(container,onState,onProgress) {
      this.container=container;
      this.onState=onState;
      this.onProgress=onProgress;
      this.rate=1;
      this.muted=false;
      this.state='ready';
      this.attempt=0;
      this.active=false;
    }
    setState(value) {
      this.state=value;
      this.onState(value);
    }
    clearTimers() {
      cancelAnimationFrame(this.animation);
      clearTimeout(this.alarm);
      clearTimeout(this.timeout);
    }
    release() {
      this.attempt++;
      this.active=false;
      this.clearTimers();
      this.events?.abort();
      const v=this.video;
      if(v) {
        this.video=null;
        v.muted=true;v.pause();
        v.removeAttribute('src');v.load();v.remove();
      }
    }
    select(item) {
      this.release();
      this.item=item;
      this.onProgress(0,item.end-item.start);
      this.setState('ready');
    }
    stop() {
      if(!this.active) return;
      if(this.state==='loading') this.select(this.item);
      else this.pause();
    }
    pause() {
      if(!this.video || !this.active) return;
      this.active=false;
      this.clearTimers();
      this.video.pause();
      this.setState('paused');
    }
    finish() {
      if(!this.video || !this.active) return;
      this.active=false;
      this.clearTimers();
      this.video.pause();
      this.video.muted=true;
      this.onProgress(this.item.end-this.item.start,this.item.end-this.item.start);
      this.setState('ended');
    }
    fail(problem='network') {
      this.release();
      this.error=problem;
      this.setState('error');
    }
    arm() {
      clearTimeout(this.alarm);
      const v=this.video;
      if(!this.active || !v || v.paused || v.seeking || this.state!=='playing')return;
      const ms=(this.item.end-v.currentTime)*1000/v.playbackRate;
      if(ms<=16) {this.finish();return;}
      this.alarm=setTimeout(()=>this.arm(),Math.max(1,ms-13));
    }
    paint() {
      const v=this.video;
      if(!v || !this.active || this.state!=='playing')return;
      const {start,end}=this.item;
      if(v.currentTime>=end-.014) {this.finish();return;}
      this.onProgress(Math.max(0,v.currentTime-start),end-start);
      this.animation=requestAnimationFrame(()=>this.paint());
    }
    waiting() {
      if(!this.active) return;
      if (this.state==='loading' && this.timeout) return;
      this.clearTimers();
      this.setState('loading');
      this.timeout=setTimeout(()=>this.fail('timeout'),18000);
    }
    playing() {
      const v=this.video;
      if(!v || !this.active || v.paused || v.seeking || v.readyState<2) return;
      if(document.hidden) {this.stop();return;}
      const {start,end}=this.item;
      if(v.currentTime>=end-.014) {this.finish();return;}
      if(v.currentTime<start-.02) {
        v.muted=true;
        v.currentTime=start;
        this.waiting();
        return;
      }
      this.clearTimers();
      this.timeout=null;
      v.muted=this.muted;
      this.setState('playing');
      this.paint();this.arm();
    }
    create() {
      this.events=new AbortController();
      const {start,end,url}=this.item;
      const v=this.video=document.createElement('video');
      v.playsInline=true;
      v.preload='none';
      v.disablePictureInPicture=true;
      v.disableRemotePlayback=true;
      v.tabIndex=-1;
      v.muted=true;
      const on=(name,handler)=>v.addEventListener(name,handler,{signal:this.events.signal});
      on('loadedmetadata',()=>{
        if(!Number.isFinite(v.duration) || start>=v.duration || end>v.duration+.25) {this.fail('timing');return;}
        if(Math.abs(v.currentTime-start)>.025) v.currentTime=start;
      });
      on('seeking',()=>{
        v.muted=true;
        if(!this.active || v.currentTime<start-.02 || v.currentTime>end+.025) {
          if(this.active)this.finish();
          return;
        }
        this.waiting();
      });
      on('seeked',()=>{if(v.readyState>=3) this.playing();});
      on('play',()=>{if(!this.active)v.pause();});
      on('playing',()=>this.playing());
      on('waiting',()=>this.waiting());
      on('pause',()=>{
        if(!this.active || !v.paused)return;
        if(v.currentTime>=end-.08) this.finish();
        else this.pause();
      });
      on('ended',()=>this.finish());
      on('timeupdate',()=>{if(this.active && !v.seeking && v.currentTime>=end-.014) this.finish();});
      on('ratechange',()=>this.arm());
      on('error',()=>this.fail());
      this.container.replaceChildren(v);
      v.src=url+'#t='+start.toFixed(3)+','+end.toFixed(3);
      v.currentTime=start;
      return v;
    }
    play(fromStart=false) {
      if(!this.item || document.hidden)return;
      const v=this.video || this.create();
      const attempt=++this.attempt;
      const {start,end}=this.item;
      if(fromStart || this.state==='ended' || v.currentTime>=end-.05 || v.currentTime<start-.02) {
        v.muted=true;
        v.currentTime=start;
        this.onProgress(0,end-start);
      }
      this.active=true;
      this.waiting();
      v.defaultPlaybackRate=this.rate;
      v.playbackRate=this.rate;
      v.play().then(()=>{
        if(attempt===this.attempt && this.state==='loading') this.playing();
      }).catch(error=>{
        if(attempt===this.attempt && this.active)this.fail(error.name==='NotAllowedError'?'blocked':'network');
      });
    }
    toggle() {
      if(this.active)this.stop();
      else this.play();
    }
    speed(value) {
      this.rate=value;
      if(this.video)this.video.playbackRate=value;
      this.arm();
    }
    mute(value) {
      this.muted=value;
      if(this.video && this.state==='playing')this.video.muted=value;
    }
  }
  globalThis.Vazhe.Clip=Clip;
})();
