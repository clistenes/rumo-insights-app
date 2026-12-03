'use client';

import {useCallback} from 'react';
import {request} from './demo-request';
import PreliminaryRecords from './preliminary-records';

export default function PreliminaryPanel({base,profile,path,cycleId,label}){
  const access=useCallback(options=>request(base,profile,path,options),[base,profile,path]);
  return <PreliminaryRecords access={access} editable={profile.mode==='client'} cycleId={cycleId} label={label}
    cache={'rumo.preliminary.'+profile.token+'.'+cycleId}/>;
}
