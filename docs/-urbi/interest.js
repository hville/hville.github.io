// What is worth a stroll. Any place not listed here is never drawn: for this map it does not exist.
// Remove a line to blank out that kind of place. The names on the left are the `subclass` values of
// https://openmaptiles.org/schema/#poi, mostly the same as OpenStreetMap tags.

// The letter is what the URL uses to hide a group
export const groups = {
	f: { color: '#ffb454', kinds: { // food and drink
		cafe: 'café // café',
		bar: 'bar // bar',
		pub: 'pub // pub',
		biergarten: 'beer garden // brasserie en plein air',
		restaurant: 'restaurant // restaurant',
		ice_cream: 'ice cream // glacier',
		food_court: 'food court // aire de restauration',
		marketplace: 'market // marché',
		bakery: 'bakery // boulangerie',
		pastry: 'pastry shop // pâtisserie',
		confectionery: 'sweets // confiserie',
		chocolate: 'chocolate // chocolaterie',
		cheese: 'cheese // fromagerie',
		deli: 'deli // épicerie fine',
		coffee: 'coffee // café en grains',
		tea: 'tea // thé'
	}},
	s: { color: '#ff7eb6', kinds: { // browsing
		books: 'books // librairie',
		antiques: 'antiques // antiquités',
		art: 'art shop // galerie-boutique',
		craft: 'crafts // artisanat',
		second_hand: 'second hand // friperie, occasion',
		charity: 'charity shop // boutique solidaire',
		music: 'records // disquaire',
		musical_instrument: 'musical instruments // instruments de musique',
		video_games: 'video games // jeux vidéo',
		games: 'games // jeux',
		toys: 'toys // jouets',
		gift: 'gifts // cadeaux',
		florist: 'florist // fleuriste',
		clothes: 'clothes // vêtements',
		shoes: 'shoes // chaussures',
		bag: 'bags // sacs',
		jewelry: 'jewellery // bijouterie',
		fabric: 'fabric // tissus',
		interior_decoration: 'home decoration // décoration'
	}},
	c: { color: '#8ab8ff', kinds: { // culture and sights
		museum: 'museum // musée',
		gallery: 'art gallery // galerie d\'art',
		artwork: 'public art // art public',
		attraction: 'sight // curiosité',
		viewpoint: 'viewpoint // point de vue',
		zoo: 'zoo // zoo',
		aquarium: 'aquarium // aquarium',
		theatre: 'theatre // théâtre',
		cinema: 'cinema // cinéma',
		arts_centre: 'arts centre // centre d\'art',
		library: 'library // bibliothèque',
		monument: 'monument // monument',
		castle: 'castle // château',
		ruins: 'ruins // ruines',
		// places of worship, by religion
		christian: 'church // église',
		jewish: 'synagogue // synagogue',
		muslim: 'mosque // mosquée',
		buddhist: 'Buddhist temple // temple bouddhiste',
		hindu: 'Hindu temple // temple hindou',
		sikh: 'gurdwara // gurdwara'
	}},
	g: { color: '#7fd18b', kinds: { // green
		park: 'park or square // parc ou place',
		garden: 'garden // jardin',
		playground: 'playground // aire de jeux'
	}}
}

// The morning and evening maps go by kind of place, not by actual opening hours: the tiles have none.
// A kind can be in both. One that is in neither, such as most shops and museums, is only on the all-day map.
const outdoors = 'artwork attraction viewpoint monument castle ruins christian jewish muslim buddhist hindu sikh park',
			times = {
				m: `cafe bakery pastry coffee tea cheese deli marketplace florist garden playground ${ outdoors }`,
				e: `bar pub biergarten restaurant ice_cream food_court theatre cinema arts_centre ${ outdoors }`
			}

// time: 'm' for morning, 'e' for evening, anything else for all day
export const isOn = (kind, time) => !Object.hasOwn(times, time) || times[time].split(' ').includes(kind)

// green areas, drawn whole
const greens = ['park', 'garden', 'recreation_ground', 'wood', 'forest', 'beach'],
			noWater = ['swimming_pool', 'dock'],
			// width of streets. Motorways, trunk roads, ramps, tunnels, driveways and rails are left out
			widths = { primary: 9, secondary: 8, tertiary: 7, minor: 5, busway: 5 },
			paths = { pedestrian: 9, footway: 1.5, path: 1.5, cycleway: 1.5, steps: 2 },
			// no need for a name to be worth a look
			nameless = ['artwork', 'viewpoint', 'monument', 'playground']

export function groupOf({subclass, name}) {
	if (name || nameless.includes(subclass)) for (const id in groups) if (Object.hasOwn(groups[id].kinds, subclass)) return id
}
export const isGreen = tags => greens.includes(tags.subclass)
export const isWater = tags => !noWater.includes(tags.class) && tags.brunnel !== 'tunnel'
export const isWalk = tags => tags.subclass === 'pedestrian'
// undefined: not a street for walking
export function widthOf({class: type, subclass, service, brunnel, expressway, ramp}) {
	if (brunnel === 'tunnel' || expressway || ramp) return
	return type === 'path' ? paths[subclass] : type === 'service' ? (service === 'alley' ? 2 : undefined) : widths[type]
}
