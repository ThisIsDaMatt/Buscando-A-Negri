import bydaviiz from '../assets/personajes/bydaviiz.jpeg';
import negri from '../assets/personajes/negri.png';
import bostonblack from '../assets/personajes/bostonblack.png';
import dante from '../assets/personajes/dante.jpg';
import sheila from '../assets/personajes/sheila.jpg';
import jenny from '../assets/personajes/jenny.jpg';
import bu from '../assets/personajes/bu.jpg';
import josu from '../assets/personajes/josu.png';

export type CharacterFile = {
	slug: string;
	name: string;
	description: string;
	photo: ImageMetadata;
	link?: string;
	status?: string;
};

export const characterFiles: CharacterFile[] = [
	{
		slug: 'bydaviiz',
		name: 'ByDaviiz',
		description: 'Creador de contenido, piloto de simracing, diseñador gráfico, CEO de ADR Design, miembro de Principality y más importante aún, 2.928.382 veces campeón del mundo de Fórmula 1. Pide perras en todos sus directos. En Spa pidió DRS y ni eso le dieron.',
		photo: bydaviiz,
		link: 'https://www.twitch.tv/bydaviiz',
	},
	{
		slug: 'negri',
		name: 'Negri',
		description: 'Era la mano derecha de ByDaviiz hasta que, en Spa, se negó a darle DRS con 30 segundos de diferencia. Desde entonces, 200 frikis lo buscan en Discord. ByDaviiz sigue esperando el DRS.',
		photo: negri,
		status: 'En búsqueda desde Spa',
	},
	{
		slug: 'bostonblack',
		name: 'BostonBlack',
		description: 'De Brasil a Detroit, según a quién le preguntes. Enemigo público hasta que en el glorioso podcast con Viz lo llamó de gordo para arriba. Honor, es uno de nosotros. 100 euros y dos llamadas.',
		photo: bostonblack,
		link: 'https://www.twitch.tv/bostonblackk',
	},
	{
		slug: 'dantecrazyhd',
		name: 'DanteCrazyHD',
		description: 'Moderadora de ByDaviiz porque nadie más sabe qué hace además de eso. Es la versión de Viz pero en mujer, no se sabe cuál de los dos está peor. Saca el hacha cuando quiere banear, es su forma de sentirse importante.',
		photo: dante,
		link: 'https://www.twitch.tv/dantecrazy_hd',
	},
	{
		slug: 'sheilamolinacar',
		name: 'SheilaMolinaCar',
		description: 'Moderadora venezolana del canal. La única con una pareja cuya existencia nadie ha puesto en duda. Jenny, si estás leyendo esto, manifiéstate.',
		photo: sheila,
		link: 'https://www.twitch.tv/sheilamolinacar',
	},
	{
		slug: 'jenny',
		name: 'Jenny',
		description: 'Una de las incontables novias de ByDaviiz, su existencia es cuestionada pero Viz jura que es 100% real y que su amor es genuino. Moderadora del canal, para nada es David moderando bajo su nombre. Tiene cuentas creadas en todas las redes donde Viz seguramente stalkea a sus haters.',
		photo: jenny,
		status: 'Existencia en debate',
	},
	{
		slug: 'bu',
		name: 'Bú',
		description: 'Tuitero, currante, o al menos eso dice él, pero vaya, Twitter no es un curro. Hater #1 de ByDaviiz, solamente por el hecho de que sube clips suyos. Creador de Buscando a Negri después de ser exiliado del servidor oficial de ByDaviiz.',
		photo: bu,
		link: 'https://x.com/LawsonCabron',
	},
	{
		slug: 'josu',
		name: 'Josu',
		description: '¡Fuera fascistas de nuestros barrios! Ragebaiter histórico, se las da de progresista pero bien que vota al PP, bien ahí. No le llaméis gormiti, que os denuncia a todos, ese es su formato estrella. Actualmente nos tiene bloqueados en WhatsApp.',
		photo: josu,
	},
];
