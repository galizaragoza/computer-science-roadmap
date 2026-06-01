#!/bin/bash
# Script para reanudar Claude y apagar en caso de error (tokens/presupuesto)
export PATH="/home/x02/.local/bin:/usr/local/bin:/usr/bin:/bin"
export HOME="/home/x02"

# Ir al directorio del proyecto
cd /home/x02/Documents/Vault/Notes/Camara/Contenido/cs-roadmap/website

# Ejecutar claude
/home/x02/.local/bin/claude -r "research-batch" -p "Continua" >> /home/x02/claude_batch.log 2>&1

# Verificar si terminó con error
if [ $? -ne 0 ]; then
    echo "$(date): Sesión interrumpida o tokens agotados. Iniciando apagado..." >> /home/x02/claude_batch.log
    sudo /sbin/shutdown -h now
fi
