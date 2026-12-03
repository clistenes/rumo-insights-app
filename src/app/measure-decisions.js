'use client';

import {useCallback} from 'react';
import {request} from './demo-request';
import PreventiveMeasures from './preventive-measures';

export default function MeasureDecisions({base,profile,path,refresh}){
  const access=useCallback((route,options)=>request(base,profile,path+route,options),[base,profile,path]);
  return <PreventiveMeasures access={access} showPreliminary={profile.mode==='client'} refresh={refresh} editable/>;
}
