import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'
import stylistic from '@stylistic/eslint-plugin'

const baseRules = {
	// ==========================================
	// STANDARD ESLINT CORE RULES
	// ==========================================
	'unicode-bom': ['error', 'never'],
	'prefer-const': 'error',
	'object-shorthand': ['error', 'always'],
	'prefer-template': 'error',
	'no-useless-concat': 'error',
	'prefer-arrow-callback': 'error',
	'arrow-body-style': ['error', 'as-needed'],
	'curly': ['error', 'multi'],
	'no-else-return': ['error', { allowElseIf: false }],
	'logical-assignment-operators': ['error', 'always', { enforceForIfStatements: true }],
	'prefer-exponentiation-operator': 'error',
	'no-unneeded-ternary': ['error', { defaultAssignment: false }],
	'no-useless-computed-key': 'error',
	'no-lonely-if': 'error',
	'no-useless-rename': 'error',
	'no-useless-return': 'error',
	'operator-assignment': ['error', 'always'],
	'yoda': ['error', 'never'],
	'no-extra-boolean-cast': ['error', { enforceForInnerExpressions: true }],
	'no-lone-blocks': 'error',
	'no-regex-spaces': 'error',
	'no-undef-init': 'error',
	'prefer-numeric-literals': 'error',
	'prefer-object-spread': 'error',
	'prefer-spread': 'error',
	'no-extra-label': 'error',
	'prefer-object-has-own': 'error',
	'no-extra-bind': 'error',
	'no-unused-labels': 'error',
	'one-var': ['error', 'consecutive'],
	'strict': ['error', 'never'],

	// ==========================================
	// TYPESCRIPT SYNTAX RULES (No Type-Checker)
	// ==========================================
	'@typescript-eslint/no-unused-vars': ['error', {
		vars: 'all',
		args: 'after-used',
		ignoreRestSiblings: false,
		varsIgnorePattern: '^_',
		argsIgnorePattern: '^_',
	}],
	'@typescript-eslint/no-useless-empty-export': 'error',
	'@typescript-eslint/no-extra-non-null-assertion': 'error',
	'@typescript-eslint/no-array-constructor': 'error',
	'@typescript-eslint/ban-tslint-comment': 'error',
	'@typescript-eslint/prefer-as-const': 'error',
	'@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
	'@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'no-public' }],
	'@typescript-eslint/method-signature-style': ['error', 'method'],
	'@typescript-eslint/consistent-indexed-object-style': ['error', 'record'],
	'@typescript-eslint/consistent-generic-constructors': ['error', 'constructor'],
	'@typescript-eslint/prefer-function-type': 'error',
	'@typescript-eslint/no-wrapper-object-types': 'error',
	'@typescript-eslint/array-type': ['error', { default: 'array' }],
	'@typescript-eslint/no-import-type-side-effects': 'error',
	'@typescript-eslint/no-inferrable-types': 'error',
	'@typescript-eslint/no-unnecessary-type-constraint': 'error',

	// ==========================================
	// STYLISTIC RULES (@stylistic)
	// ==========================================
	'@stylistic/list-style': ['error', {
		empty: 'never',
		singleLine: { spacing: 'never', maxItems: 9999 },
		multiLine: { minItems: 9999 },
		overrides: {
			TSInterfaceBody: 'off',
			TSTypeLiteral: 'off',
		},
	}],
	'@stylistic/indent': ['error', 0, {
		SwitchCase: 0,
		VariableDeclarator: 0,
		outerIIFEBody: 0,
		MemberExpression: 0,
		FunctionDeclaration: { parameters: 0, body: 0 },
		FunctionExpression: { parameters: 0, body: 0 },
		StaticBlock: { body: 0 },
		CallExpression: { arguments: 0 },
		ArrayExpression: 0,
		ObjectExpression: 0,
		ImportDeclaration: 0,
		flatTernaryExpressions: true,
		offsetTernaryExpressions: false,
		ignoreComments: false,
	}],
	'@stylistic/linebreak-style': ['error', 'unix'],
	'@stylistic/curly-newline': ['error', 'never'],
	'@stylistic/nonblock-statement-body-position': ['error', 'beside'],
	'@stylistic/operator-linebreak': ['error', 'none'],
	'@stylistic/comma-spacing': ['error', { before: false, after: false }],
	'@stylistic/key-spacing': ['error', { beforeColon: false, afterColon: false }],
	'@stylistic/arrow-spacing': ['error', { before: false, after: false }],
	'@stylistic/semi-spacing': ['error', { before: false, after: false }],
	'@stylistic/space-before-blocks': ['error', 'never'],
	'@stylistic/type-annotation-spacing': ['error', { before: false, after: false }],
	'@stylistic/computed-property-spacing': ['error', 'never'],
	'@stylistic/generator-star-spacing': ['error', { before: false, after: false }],
	'@stylistic/space-before-function-paren': ['error', 'never'],
	'@stylistic/switch-colon-spacing': ['error', { before: false, after: false }],
	'@stylistic/type-generic-spacing': ['error'],
	'@stylistic/type-named-tuple-spacing': ['error'],
	'@stylistic/yield-star-spacing': ['error', { before: false, after: false }],
	'@stylistic/space-in-parens': ['error', 'never'],
	'@stylistic/no-multiple-empty-lines': ['error', { max: 0, maxEOF: 0, maxBOF: 0 }],
	'@stylistic/implicit-arrow-linebreak': ['error', 'beside'],
	'@stylistic/lines-between-class-members': ['error', 'never'],
	'@stylistic/eol-last': ['error', 'never'],
	'@stylistic/comma-dangle': ['error', 'never'],
	'@stylistic/quote-props': ['error', 'as-needed'],
	'@stylistic/semi': ['error', 'never'],
	'@stylistic/no-extra-semi': 'error',
	'@stylistic/template-curly-spacing': ['error', 'never'],
	'@stylistic/multiline-ternary': ['error', 'never'],
	'@stylistic/block-spacing': ['error', 'never'],
	'@stylistic/member-delimiter-style': ['error', {
		multiline: { delimiter: 'none', requireLast: false },
		singleline: { delimiter: 'comma', requireLast: false },
		multilineDetection: 'brackets',
	}],
	'@stylistic/no-extra-parens': ['error', 'all', {
		conditionalAssign: false,
		returnAssign: false,
	}],
	'@stylistic/no-multi-spaces': ['error', { ignoreEOLComments: false }],
	'@stylistic/no-trailing-spaces': 'error',
	'@stylistic/padded-blocks': ['error', 'never'],
	'@stylistic/function-call-spacing': ['error', 'never'],
	'@stylistic/no-whitespace-before-property': 'error',
	'@stylistic/rest-spread-spacing': ['error', 'never'],
	'@stylistic/space-unary-ops': ['error', { words: false, nonwords: false }],
	'@stylistic/template-tag-spacing': ['error', 'never'],
	'@stylistic/quotes': ['error', 'double', { avoidEscape: true, allowTemplateLiterals: 'never' }],
	'@stylistic/arrow-parens': ['error', 'as-needed'],
	'@stylistic/keyword-spacing': ['error', {
		before: true,
		after: true,
		overrides: {
			if: { after: false },
			for: { after: false },
			while: { after: false },
			switch: { after: false },
			try: { after: false },
			do: { after: false },
			catch: { before: false, after: false },
			else: { before: false, after: false },
			finally: { before: false, after: false },
		},
	}],
}

const typeAwareRules = {
	'@typescript-eslint/no-duplicate-type-constituents': 'error',
	'@typescript-eslint/no-useless-default-assignment': 'error',
	'@typescript-eslint/no-unnecessary-template-expression': 'error',
	'@typescript-eslint/no-unnecessary-qualifier': 'error',
	'@typescript-eslint/no-unnecessary-boolean-literal-compare': 'error',
	'@typescript-eslint/no-meaningless-void-operator': 'error',
	'@typescript-eslint/prefer-optional-chain': 'error',
	'@typescript-eslint/prefer-nullish-coalescing': 'error',
	'@typescript-eslint/prefer-includes': 'error',
	'@typescript-eslint/prefer-string-starts-ends-with': 'error',
	'@typescript-eslint/return-await': ['error', 'never'],
	'@typescript-eslint/dot-notation': 'error',
	'@typescript-eslint/no-unnecessary-type-assertion': 'error',
	'@typescript-eslint/no-unnecessary-type-arguments': 'error',
	'@typescript-eslint/non-nullable-type-assertion-style': 'error',
	'@typescript-eslint/prefer-reduce-type-parameter': 'error',
	'@typescript-eslint/prefer-return-this-type': 'error',
}

export function createConfig({ typeAware = false, tsconfigRootDir = process.cwd() } = {}) {
	return defineConfig(
		{ ignores: ['dist/**'] },
		{
			files: ['**/*.ts', '**/*.mts'],
			plugins: {
				'@typescript-eslint': tseslint.plugin,
				'@stylistic': stylistic,
			},
			languageOptions: {
				parser: tseslint.parser,
				parserOptions: typeAware
					? {
						tsconfigRootDir,
						projectService: { allowDefaultProject: ['*.ts', '*.mts'] },
					}
					: {},
			},
			rules: typeAware ? { ...baseRules, ...typeAwareRules } : baseRules,
		}
	)
}

export default createConfig({ typeAware: false })