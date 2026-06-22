fetch('http://localhost:3000/api/emergency', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    patientName: 'xyz',
    hospitalName: 'BIMR',
    bloodGroup: 'A+',
    unitsNeeded: 1,
    contactNumber: '6265541582',
    city: 'Indore',
    priority: 'EMERGENCY',
    latitude: 22.7,
    longitude: 75.8,
    requesterId: '11111111-1111-1111-1111-111111111111'
  })
}).then(res => res.json()).then(console.log).catch(console.error);
