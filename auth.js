// auth.js
window.handleLoginSubmit = function(e) {
    if (e) e.preventDefault();
    const userIn = document.getElementById('username');
    const passIn = document.getElementById('password');
    if (!userIn || !passIn) return;

    const u = userIn.value.trim().toLowerCase();
    const p = passIn.value.trim();

    if ((window.AJCfg?.adminUser && u === window.AJCfg.adminUser.toLowerCase() && p === window.AJCfg.adminUserPass) || 
        (u === 'aj' && p === 'ajaj')) {
        localStorage.setItem('aj_loggedIn', 'true');
        localStorage.setItem('aj_currentUser', u);
        window.renderMainInterface ? window.renderMainInterface() : location.reload();
    } else {
        alert('غلط صارف نام یا پاس ورڈ');
    }
};

window.logout = function() {
    localStorage.removeItem('aj_loggedIn');
    localStorage.removeItem('aj_currentUser');
    window.renderLoginView ? window.renderLoginView() : location.reload();
};
