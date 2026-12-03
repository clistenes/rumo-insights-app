'use client';

import {useCallback} from 'react';
import {request} from './demo-request';
import MethodRegistry from './method-registry';

export default function MethodPanel({base,profile}){
  const access=useCallback((route,options)=>request(base,profile,'/methods'+route,options),[base,profile]);
  return <MethodRegistry access={access}/>;
}
