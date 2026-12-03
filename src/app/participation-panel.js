'use client';

import {useCallback} from 'react';
import {request} from './demo-request';
import ParticipationDashboard from './participation-dashboard';

export default function ParticipationPanel({base,profile,path}){
  const access=useCallback((suffix,options)=>request(base,profile,path+'/participation'+suffix,options),[base,profile,path]);
  return <ParticipationDashboard access={access}/>;
}
