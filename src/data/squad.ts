import thisisdamatt from '../assets/personajes/thisisdamatt.png';
import muya from '../assets/personajes/muya.png';
import fran from '../assets/personajes/fran.png';
import deiul from '../assets/personajes/deiul.png';
import rober from '../assets/personajes/rober.png';
import flatayar from '../assets/personajes/flatayar.png';
import renfe from '../assets/personajes/renfe.png';
import magic from '../assets/personajes/magic.png';

export type SquadMember = {
	slug: string;
	name: string;
	description?: string;
	photo: ImageMetadata;
};

export const squadMembers: SquadMember[] = [
	{ slug: 'thisisdamatt', name: 'ThisIsDaMatt', description: 'Intento de youtuber y, según ByDaviiz, la peor persona del mundo.', photo: thisisdamatt },
	{ slug: 'muya', name: 'Muya', description: 'Prófugo de la ética y de la moral. Adicto a ByDaviiz.', photo: muya },
	{ slug: 'fran-17', name: 'Fran_17', photo: fran },
	{ slug: 'gillotino-rossi', name: 'Gillotino Rossi', photo: deiul },
	{ slug: 'iammroberrrto', name: 'IammRoberrto', photo: rober },
	{ slug: 'flatayar33', name: 'flatayar33', photo: flatayar },
	{ slug: 'ktolonelli', name: 'ktolonelli', description: 'Renfe', photo: renfe },
	{ slug: 'magic-33-alonso', name: 'magic_33_alonso', description: 'Filtrador', photo: magic },
];
