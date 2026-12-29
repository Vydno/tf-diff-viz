#!/bin/bash
set -euo pipefail

dnf update -y
dnf install -y postgresql15 jq

systemctl enable --now amazon-ssm-agent

cat > /etc/motd <<'MOTD'
orchard-production bastion
Sessions are recorded. Read-only database access: psql-ro
MOTD

install -d -m 0750 /var/log/sessions
echo 'TMOUT=3600' > /etc/profile.d/timeout.sh
