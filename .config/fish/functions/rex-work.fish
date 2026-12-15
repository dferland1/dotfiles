function rex-work --description 'Start a Rex session with the Pi work profile'
    set -l pi_path (command -s pi)
    or return 127
    command rex new work --cwd "$PWD" -- "$pi_path" --agent-dir "$HOME/.pi/work" $argv
end
