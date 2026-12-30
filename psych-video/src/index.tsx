import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {Video} from './Video';

const Root: React.FC = () => (
  <Composition id="Psych" component={Video} durationInFrames={1500} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
