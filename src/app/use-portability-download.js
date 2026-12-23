'use client';

import {useEffect,useRef,useState} from 'react';

export function usePortabilityDownload(request,base,profile) {
  const pending=useRef(null);
  const [downloading,setDownloading]=useState(false);
  useEffect(()=>()=>pending.current?.abort(),[]);

  function cancel() {
    pending.current?.abort();
    pending.current=null;
    setDownloading(false);
  }

  async function download(button,path,name) {
    const controller=new AbortController();
    pending.current?.abort();
    pending.current=controller;
    setDownloading(true);
    try {
      const data=await request(base,profile,path,{binary:true,signal:controller.signal});
      // The response can finish before the panel's toggle event unmounts the form.
      if(controller.signal.aborted || !button.isConnected || button.closest('details:not([open])'))return;
      const url=URL.createObjectURL(data);
      const link=document.createElement('a');
      link.href=url;link.download=name;link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),2000);
    }catch(error){
      if(!controller.signal.aborted)throw error;
    }finally{
      if(!controller.signal.aborted){
        pending.current=null;
        setDownloading(false);
      }
    }
  }
  return {download,downloading,cancel};
}
