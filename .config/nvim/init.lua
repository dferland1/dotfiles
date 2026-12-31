vim.o.number = true
vim.o.wrap = false

vim.o.tabstop = 2
vim.o.shiftwidth = 2
if vim.env.REX_BLOCK or vim.env.SSH_CONNECTION then
	vim.g.clipboard = 'osc52'
end
vim.o.clipboard = 'unnamedplus'

vim.o.smartcase = true
vim.o.ignorecase = true

vim.o.hlsearch = true
vim.o.completeopt = 'menuone,noselect,popup'
vim.o.cursorline = true
vim.o.signcolumn = 'yes'
vim.o.laststatus = 3
vim.o.winborder = 'rounded'

vim.g.mapleader = vim.keycode('<space>')

vim.pack.add({
	'https://github.com/nvim-lua/plenary.nvim',
	'https://github.com/nvim-treesitter/nvim-treesitter',
	'https://github.com/neovim/nvim-lspconfig',
	'https://github.com/kdheepak/lazygit.nvim',
	'https://github.com/lewis6991/gitsigns.nvim',
	'https://github.com/rrethy/vim-illuminate',
	'https://github.com/MunifTanjim/nui.nvim',
	'https://github.com/nvim-tree/nvim-web-devicons',
	{ src = 'https://github.com/nvim-neo-tree/neo-tree.nvim', version = 'v3.x' },
	'https://github.com/MeanderingProgrammer/render-markdown.nvim',
	'https://github.com/karb94/neoscroll.nvim',
	'https://github.com/nvim-lualine/lualine.nvim',
	'https://github.com/saghen/blink.cmp',
	'https://github.com/saghen/blink.lib',
	'https://github.com/folke/which-key.nvim',
	'https://github.com/ClearAspect/onehalf',
	'https://github.com/rachartier/tiny-inline-diagnostic.nvim',
	'https://github.com/LintaoAmons/scratch.nvim',
	'https://github.com/mason-org/mason.nvim',
	'https://github.com/ibhagwan/fzf-lua',
})

vim.o.background = 'light'
vim.cmd.colorscheme('onehalflight')

-- Prisma LSP provides language features, not syntax highlighting. Install and
-- enable the Prisma Tree-sitter parser for highlighted schema files.
require('nvim-treesitter').setup({})
require('nvim-treesitter').install({ 'prisma', 'dockerfile' })
vim.api.nvim_create_autocmd('FileType', {
	pattern = 'prisma',
	callback = function(args)
		vim.treesitter.start(args.buf, 'prisma')
	end,
})

-- Hightlight on yank
vim.api.nvim_create_autocmd('TextYankPost', {
	group = vim.api.nvim_create_augroup('highlight_yank', { clear = true }),
	callback = function()
		vim.highlight.on_yank({ timeout = 100 })
	end,
})


-- Scratch
require('scratch').setup({
	file_picker = "fzflua",
	filetypes = { "lua", "sh", "ts", "html" }
})

-- Diagnostics

require('tiny-inline-diagnostic').setup({
	preset = "powerline",
	options = {
		multilines = true,
		show_code = false
	}
})

vim.diagnostic.config({
	virtual_lines = false,
	virtual_text = false,
	severity_sort = true,
	signs = {
		text = {
			[vim.diagnostic.severity.ERROR] = '✘',
			[vim.diagnostic.severity.WARN]  = '⚠',
			[vim.diagnostic.severity.INFO]  = 'ⓘ',
			[vim.diagnostic.severity.HINT]  = '➤',
		},
	},
})

vim.keymap.set('n', 'Q', vim.diagnostic.open_float, { desc = 'Line diagnostics (float)' })
vim.keymap.set('n', '<leader>d', vim.diagnostic.setloclist, { desc = 'Diagnostics list' })

-- LSP

require('mason').setup()

vim.lsp.config('*', {
	capabilities = require('blink.cmp').get_lsp_capabilities(),
})

vim.lsp.config('lua_ls', {
	settings = {
		Lua = {
			runtime = {
				version = 'LuaJIT',
			},
			diagnostics = {
				globals = { 'vim' },
			},
			workspace = {
				checkThirdParty = false,
				library = vim.api.nvim_get_runtime_file('', true),
			},
			telemetry = {
				enable = false,
			},
		},
	},
})
vim.lsp.enable('lua_ls')
-- Prisma projects live in workspace packages; use the Prisma config as the
-- root marker instead of the monorepo's top-level .git directory.
vim.lsp.config('prismals', {
	root_markers = { 'prisma.config.ts', 'package.json' },
})
vim.lsp.enable('prismals')

local oxfmt_root_dir = vim.lsp.config.oxfmt.root_dir
vim.lsp.config('oxfmt', {
	root_dir = function(bufnr, on_dir)
		oxfmt_root_dir(bufnr, function(root)
			local ft = vim.bo[bufnr].filetype
			if not root and (ft == 'json' or ft == 'jsonc' or ft == 'json5') then
				root = vim.fs.dirname(vim.api.nvim_buf_get_name(bufnr))
			end
			on_dir(root)
		end)
	end,
})
vim.lsp.enable('oxfmt')
vim.lsp.enable('oxlint')
vim.lsp.enable('tilt_ls')
vim.lsp.enable('rust_analyzer')
vim.lsp.enable('taplo')
vim.lsp.enable('gopls')


vim.lsp.config('phpantom_lsp', {
	cmd = { 'phpantom_lsp' },
	filetypes = { 'php' },
	root_markers = { '.phpantom.toml', '.git', 'composer.json' },
})
vim.lsp.enable('phpantom_lsp')

-- Typescript 7
vim.lsp.config('ts7', {
	cmd = { 'tsc', '--lsp', '--stdio' },
	filetypes = { 'javascript', 'javascriptreact', 'typescript', 'typescriptreact' },
	root_markers = { 'tsconfig.json', 'jsconfig.json', 'package.json', '.git' },
})

vim.lsp.enable('ts7')

-- Launch sourcekit-lsp through `xcrun` so it resolves to the active Xcode toolchain (which has the iOS SDK).
vim.lsp.config('sourcekit', {
	cmd = { 'xcrun', 'sourcekit-lsp' },
})
vim.lsp.enable('sourcekit')

-- Format on save via LSP. If a dedicated formatter (oxfmt) is attached, only it
-- formats; otherwise fall back to whatever language server offers formatting.
vim.api.nvim_create_autocmd('BufWritePre', {
	callback = function(args)
		local has_oxfmt = false
		for _, c in ipairs(vim.lsp.get_clients({ bufnr = args.buf })) do
			if c.name == 'oxfmt' then
				has_oxfmt = true
				break
			end
		end
		vim.lsp.buf.format({
			bufnr = args.buf,
			timeout_ms = 2000,
			filter = function(client)
				if has_oxfmt then
					return client.name == 'oxfmt'
				end
				return true
			end,
		})
	end,
})

vim.keymap.set({ 'n', 'v' }, '<leader>a', vim.lsp.buf.code_action, { desc = 'Code actions' })
vim.keymap.set('n', 'gy', vim.lsp.buf.type_definition, { desc = 'Go to type definition' })

-- Git

vim.g.lazygit_floating_window_scaling_factor = 1

require('gitsigns').setup {
	current_line_blame = true,
	on_attach = function(bufnr)
		local gitsigns = require('gitsigns')

		local function map(mode, l, r, opts)
			opts = opts or {}
			opts.buffer = bufnr
			vim.keymap.set(mode, l, r, opts)
		end

		-- Navigation
		map('n', ']c', function()
			if vim.wo.diff then
				vim.cmd.normal({ ']c', bang = true })
			else
				gitsigns.nav_hunk('next')
			end
		end, { desc = 'Next hunk' })

		map('n', '[c', function()
			if vim.wo.diff then
				vim.cmd.normal({ '[c', bang = true })
			else
				gitsigns.nav_hunk('prev')
			end
		end, { desc = 'Previous hunk' })

		-- Actions
		map('n', '<leader>hs', gitsigns.stage_hunk, { desc = 'Stage hunk' })
		map('n', '<leader>hr', gitsigns.reset_hunk, { desc = 'Reset hunk' })

		map('v', '<leader>hs', function()
			gitsigns.stage_hunk({ vim.fn.line('.'), vim.fn.line('v') })
		end, { desc = 'Stage selected hunk' })

		map('v', '<leader>hr', function()
			gitsigns.reset_hunk({ vim.fn.line('.'), vim.fn.line('v') })
		end, { desc = 'Reset selected hunk' })

		map('n', '<leader>hS', gitsigns.stage_buffer, { desc = 'Stage buffer' })
		map('n', '<leader>hR', gitsigns.reset_buffer, { desc = 'Reset buffer' })
		map('n', '<leader>hp', gitsigns.preview_hunk, { desc = 'Preview hunk' })
		map('n', '<leader>hi', gitsigns.preview_hunk_inline, { desc = 'Preview hunk inline' })

		map('n', '<leader>hb', function()
			gitsigns.blame_line({ full = true })
		end, { desc = 'Blame line' })

		map('n', '<leader>hd', gitsigns.diffthis, { desc = 'Diff this' })

		map('n', '<leader>hD', function()
			gitsigns.diffthis('~')
		end, { desc = 'Diff this (~)' })

		map('n', '<leader>hQ', function() gitsigns.setqflist('all') end, { desc = 'Hunks to quickfix (all)' })
		map('n', '<leader>hq', gitsigns.setqflist, { desc = 'Hunks to quickfix' })

		-- Text object
		map({ 'o', 'x' }, 'ih', gitsigns.select_hunk, { desc = 'Select hunk' })
	end
}

vim.keymap.set('n', '<leader>g', vim.cmd.LazyGit, { desc = 'Open Lazygit' })

-- Markdown

require('render-markdown').setup({})

-- Scrolling

require('neoscroll').setup({})

-- Statusline

require('lualine').setup({
	options = {
		theme = 'onehalflight',
		globalstatus = true,
		component_separators = { left = '', right = '' },
		section_separators = { left = '', right = '' },
	},
	sections = {
		lualine_a = { 'mode' },
		lualine_b = { 'branch', 'diff', 'diagnostics' },
		lualine_c = { 'filename' },
		lualine_x = { 'filetype' },
		lualine_y = { 'progress' },
		lualine_z = { 'location' },
	},
})

-- Completion

local cmp = require('blink.cmp')
cmp.setup({
	keymap = {
		preset = 'default',
		['<CR>'] = { 'accept', 'fallback' },
	},
	completion = {
		documentation = { auto_show = true },
	},
	sources = {
		default = { 'lsp', 'path', 'buffer' },
	},
	fuzzy = { implementation = "lua" }
})

-- Search
local fzf = require('fzf-lua')

fzf.setup({ "ivy" })
fzf.register_ui_select()

vim.keymap.set('n', '<leader>f', FzfLua.global, { desc = 'Fzf find files' })
vim.keymap.set('n', '<leader>s', FzfLua.lsp_live_workspace_symbols, { desc = 'Fzf search symbols' })

vim.keymap.set('n', '<leader>t', function()
	FzfLua.live_grep({
		cwd = vim.fs.root(0, { '.git' }) or vim.fn.getcwd(),
		hidden = true,
	})
end, { desc = 'Fzf live grep' })

vim.keymap.set('n', '<leader>z', FzfLua.zoxide, { desc = 'Fzf search directories' })



-- Which-key

local wk = require('which-key')
wk.setup({})
wk.add({
	{ '<leader>h', group = 'Git hunks' },
})


-- File browser
require('neo-tree').setup({
	filesystem = {
		filtered_items = { visible = true },
		window = {
			mappings = {
				['h'] = 'close_node',
				['l'] = {
					function(state)
						local node = state.tree:get_node()
						if node and node.type == 'directory' and not node:is_expanded() then
							state.commands.toggle_node(state)
						end
					end,
					desc = 'Expand folder',
				},
			},
		},
	},
})

vim.keymap.set('n', '<leader>e', '<cmd>Neotree filesystem toggle reveal<CR>', { desc = 'Toggle file tree' })
vim.keymap.set('n', '<leader>cw', function()
	require('neo-tree.command').execute({ source = 'filesystem', dir = vim.fn.getcwd() })
end, { desc = 'Open file tree in working directory' })

-- Keymaps

vim.keymap.set('n', '<C-h>', '<C-w>h', { noremap = true, silent = true })
vim.keymap.set('n', '<C-j>', '<C-w>j', { noremap = true, silent = true })
vim.keymap.set('n', '<C-k>', '<C-w>k', { noremap = true, silent = true })
vim.keymap.set('n', '<C-l>', '<C-w>l', { noremap = true, silent = true })

vim.keymap.set('n', '<Esc>', '<cmd>nohlsearch<CR>')
vim.keymap.set('n', '<leader>r', '<cmd>edit!<CR>', { desc = 'Reload file from disk (:e!)' })
vim.keymap.set('n', '<leader>o', '<cmd>only<CR>', { desc = 'Close all other splits' })
