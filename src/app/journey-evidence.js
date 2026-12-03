'use client';

import {useCallback} from 'react';
import {request} from './demo-request';
import JourneyFiles from './journey-files';

export default function JourneyEvidence({base,profile,url,stages,...props}){
  const access=useCallback((suffix,options)=>request(base,profile,url+'/evidence'+suffix,options),[base,profile,url]);
  return <JourneyFiles {...props} access={access} activities={stages.flatMap(stage=>stage.activities)}/>;
}
