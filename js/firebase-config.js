// firebase-config.js
const firebaseConfig = {
    apiKey: "AIzaSyCcic3AE4pwj3PtqJUK3pKzKo4tjepbuZI",
    authDomain: "gustta-cortes-46a7d.firebaseapp.com",
    databaseURL: "https://gustta-cortes-46a7d-default-rtdb.firebaseio.com",
    projectId: "gustta-cortes-46a7d",
    storageBucket: "gustta-cortes-46a7d.firebasestorage.app",
    messagingSenderId: "1008565816051",
    appId: "1:1008565816051:web:79d6eb1ea2211845b40586"
};
firebase.initializeApp(firebaseConfig);
const db = firebase.database();