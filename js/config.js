/* ============================================================
   AUTO IMPORT — configuration du site (tout se modifie ici)
   Site 100 % statique : aucune dépendance serveur, aucun abonnement.
   ============================================================ */
window.AI_CONFIG = {
  name: "Auto Import",
  phone: "03 83 31 11 25",
  phoneTel: "+33383311125",
  email: "autoimport54@wanadoo.fr",

  /* Le numéro du garage est un fixe : un SMS ne peut pas y arriver.
     Si le garage possède un portable, le renseigner ici (ex. "+33612345678") :
     le bouton « Envoyer par SMS » apparaîtra tout seul dans la réservation. */
  smsNumber: "",

  address: {
    street: "2 bis rue Frédéric Mistral",
    zip: "54770",
    city: "Dommartin-sous-Amance",
    region: "Meurthe-et-Moselle",
    country: "FR"
  },
  geo: { lat: 48.7406588, lng: 6.2405701 },
  mapsUrl: "https://www.google.com/maps/place/Auto+Import/@48.7406588,6.2405701,17z/data=!4m6!3m5!1s0x479497100fddde3b:0x4171574f3685805c!8m2!3d48.7406588!4d6.2405701!16s%2Fg%2F11f62g_ngd?entry=ttu&g_ep=EgoyMDI2MTEyMy4wIKXMDSoASAFQAw%3D%3D",
  directionsUrl: "https://www.google.com/maps/dir/?api=1&destination=48.7406588,6.2405701",
  facebook: "https://www.facebook.com/p/Auto-import-100089583957136/",

  /* Horaires (0 = dimanche … 6 = samedi), format "HH:MM" */
  tz: "Europe/Paris",
  hours: {
    0: [],
    1: [["08:00", "12:00"], ["14:00", "19:00"]],
    2: [["08:00", "12:00"], ["14:00", "19:00"]],
    3: [["08:00", "12:00"], ["14:00", "19:00"]],
    4: [["08:00", "12:00"], ["14:00", "19:00"]],
    5: [["08:00", "12:00"], ["14:00", "19:00"]],
    6: [["08:00", "12:00"]]
  },

  /* Réservation */
  booking: {
    slotMinutes: 30,        // pas entre deux créneaux proposés
    daysAhead: 21,          // nombre de jours proposés
    sameDayLeadHours: 2,    // pour « aujourd'hui » : créneaux à au moins 2 h d'ici
    durationMinutes: 60     // durée du rendez-vous dans le fichier agenda (.ics)
  }
};
