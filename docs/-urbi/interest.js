// What is worth a stroll. Anything not listed here is never requested nor drawn: for this map it does not exist.
// Values are OpenStreetMap tags, see https://wiki.openstreetmap.org/wiki/Map_features

// places, by group. The letter is what the URL uses to hide a group
export const groups = {
	f: { color: '#ffb454', tags: { // food and drink
		amenity: 'cafe bar pub biergarten restaurant ice_cream food_court marketplace',
		shop: 'bakery pastry confectionery chocolate cheese deli coffee tea spices'
	}},
	s: { color: '#ff7eb6', tags: { // browsing
		shop: 'books antiques art craft second_hand music musical_instrument games toys gift florist clothes shoes jewelry ceramics fabric pottery frame'
	}},
	c: { color: '#8ab8ff', tags: { // culture and sights
		tourism: 'museum gallery artwork attraction viewpoint zoo aquarium',
		amenity: 'theatre cinema arts_centre library fountain',
		historic: 'monument memorial castle fort ruins church building ship lighthouse city_gate'
	}},
	g: { color: '#7fd18b', tags: { // green
		leisure: 'park garden nature_reserve playground',
		natural: 'wood beach'
	}}
}

const waters = { natural: 'water', waterway: 'river canal stream' },
			// streets by line width. Alleys and paths are thin, motorways and trunk roads are left out
			streets = {
				pedestrian: 9, living_street: 7, residential: 6, unclassified: 6, tertiary: 8, secondary: 9, primary: 10,
				footway: 1.5, path: 1.5, steps: 2, cycleway: 1.5, service: 2
			},
			maxKmh = 50

const has = (tags, table) => Object.keys(table).some( k => table[k].split(' ').includes(tags[k]) )

// '50', '30 mph'. No number: slow enough
function isFast({maxspeed=''}) {
	const speed = parseFloat(maxspeed)
	return speed * (maxspeed.includes('mph') ? 1.609 : 1) > maxKmh
}

// => {type: 'place', group} | {type: 'water'} | {type: 'street', width, walk} | undefined
export function classify(tags={}) {
	for (const id in groups) if (has(tags, groups[id].tags)) return {type: 'place', group: id}
	if (has(tags, waters)) return {type: 'water'}
	const width = streets[tags.highway]
	if (width && !isFast(tags)) return {type: 'street', width, walk: tags.highway === 'pedestrian'}
}

const anyOf = words => `"^(${ words.replaceAll(' ', '|') })$"`

// Overpass query for a box [south, west, north, east]
export function query(box) {
	const places = Object.values(groups).flatMap( g => Object.entries(g.tags) )
		.map( ([k, words]) => `nwr[${k}~${ anyOf(words) }];` ).join('')
	return `[out:json][timeout:25][bbox:${ box }];`
		+ `(${ places }way[natural=water];way[waterway~${ anyOf(waters.waterway) }][!tunnel];`
		+ `way[highway~${ anyOf(Object.keys(streets).filter( k => k !== 'service' ).join(' ')) }][footway!~"sidewalk|crossing"][!tunnel];`
		+ `way[highway=service][service=alley];);out geom;`
		// lakes and rivers can be huge: only the part inside the box
		+ `rel[natural=water];out geom(${ box });`
}
