// app.js
window.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('aj_loggedIn') === 'true') {
        if (window.renderMainInterface) {
            window.renderMainInterface();
        }
    }
});
