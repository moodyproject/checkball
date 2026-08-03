export const DEMO_PLAYER_ID = Object.freeze({
  MAYA_BROOKS: 'maya-brooks',
  ANDRE_WILLIAMS: 'andre-williams',
  DEVON_LEE: 'devon-lee',
  NIA_PATEL: 'nia-patel',
  MARCUS_GREEN: 'marcus-green',
  ELENA_RIVERA: 'elena-rivera',
  JALEN_PRICE: 'jalen-price',
  SAMIR_KHAN: 'samir-khan',
})

export const DEMO_COURT_ID = Object.freeze({
  WEST_4TH: 'west-4th',
  TOMPKINS: 'tompkins',
  DYCKMAN: 'dyckman',
  RUCKER: 'rucker',
  BROOKLYN_BRIDGE: 'brooklyn-bridge',
  MCCARREN: 'mccarren',
  LINCOLN_TERRACE: 'lincoln-terrace',
  ASTORIA: 'astoria',
  MAURICE: 'maurice',
})

export const DEMO_PLAYER_IDS = new Set(Object.values(DEMO_PLAYER_ID))
export const DEMO_COURT_IDS = new Set(Object.values(DEMO_COURT_ID))
