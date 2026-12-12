export const classes = [
  { id: 'warrior', name: 'Wojownik', icon: '⚔️', description: 'Walka w zwarciu i wytrzymałość.', specs: [{id:'body',name:'Body'},{id:'mental',name:'Mental'}] },
  { id: 'sura', name: 'Sura', icon: '🔮', description: 'Mroczna magia i zaklęta broń.', specs: [{id:'weapon',name:'WP – Broń'},{id:'black-magic',name:'BM – Magia'}] },
  { id: 'shaman', name: 'Szaman', icon: '☯️', description: 'Magia smoka i wsparcie.', specs: [{id:'dragon',name:'Smok'},{id:'healer',name:'Leczenie'}] },
  { id: 'ninja', name: 'Ninja', icon: '影', description: 'Szybkość, precyzja i dystans.', specs: [{id:'blade',name:'Sztylety'},{id:'archer',name:'Łuk'}] }
] as const;
