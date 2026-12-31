import { setUpComposer } from './composer.js';
import { animateLogos } from './face.js';
import { setUpReactions } from './reactions.js';
import { setUpSharing } from './share.js';

const isPostPage = location.pathname.startsWith('/p/');
if (isPostPage && location.search) history.replaceState(null, '', location.pathname);

const composer = document.querySelector('.write');
if (composer) setUpComposer(composer);

const picker = document.getElementById('picker');
if (picker) setUpReactions(picker);

setUpSharing();
animateLogos(document.querySelectorAll('.word .face, .say .face'));
