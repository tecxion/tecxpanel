# Paso: PowerDNS en bucle de arranque. La página DNS antigua lo instalaba y lo dejaba
# habilitado; desde 2.18 el panel no lo usa. Si está habilitado pero NO funciona
# (p. ej. "Unable to bind to UDP socket": el puerto 53 lo tiene systemd-resolved o
# la IP de local-address ya no es del servidor), systemd lo reintenta sin fin y llena
# el log. Solo se desactiva en ese caso: un PowerDNS que funciona no se toca.
STEP_DESC="Desactivar PowerDNS que no arranca (bucle de errores)"
step_check() {
    systemctl is-enabled --quiet pdns 2>/dev/null || return 1
    ! systemctl is-active --quiet pdns
}
step_preview() {
    warn "pdns.service está habilitado pero no arranca: se desactivará (no se borra nada)."
}
step_run() {
    # Un fallo aquí no debe deshacer la actualización entera.
    systemctl disable --now pdns || { warn "No se pudo desactivar pdns; hazlo a mano: systemctl disable --now pdns"; return 0; }
    systemctl reset-failed pdns 2>/dev/null || true
    log "PowerDNS desactivado. Para volver a usarlo: systemctl enable --now pdns"
}
