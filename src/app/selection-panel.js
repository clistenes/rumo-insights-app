'use client';

import {useCallback} from 'react';
import {request} from './demo-request';
import InvitationPanel from './invitation-panel';
import DocumentSelection from './document-selection';

export default function SelectionPanel({base,profile,path,documents,refresh}){
  const access=useCallback((suffix,options)=>request(base,profile,path+'/selection'+suffix,options),[base,profile,path]);
  const invites=useCallback((suffix,options)=>request(base,profile,path+'/invitations'+suffix,options),[base,profile,path]);
  return <DocumentSelection access={access} documents={documents} refresh={refresh} editable
    invitation={(selection,onConflict,updating)=><InvitationPanel access={invites} selection={selection} onConflict={onConflict} updating={updating} demo/>}/>;
}
