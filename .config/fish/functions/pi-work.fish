function pi-work --description 'Run Pi with the work profile'
    PI_FOOTER_CONFIG="$HOME/.pi/agent/extensions/pi-footer.json" command pi --agent-dir "$HOME/.pi/work" $argv
end
