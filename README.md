# BLL Mémory

Jeu photo de Noël sur téléphone : retrouver l'année, le lieu ou le département.

- `index.html` : la page des joueurs, sur téléphone
- `animateur.html` : l'écran télé, qui lance la partie et affiche le classement
- `atelier.html` : ajouter ou retirer des photos, puis télécharger le nouveau `photos.bll`
- `photos.bll` : photos et réponses, chiffrées (AES-256)

Ne jamais déposer ici le code, le QR code ou les photos d'origine : le dépôt est public.

Liaison télé/téléphones : directe (PeerJS), ou par un relais MQTT public avec messages chiffrés quand le direct ne passe pas (4G/5G).
Bibliothèques : PeerJS, MQTT.js et qrcode-generator, sous licence MIT.
