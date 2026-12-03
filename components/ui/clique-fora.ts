import type { MouseEvent } from 'react'

/**
 * Fechar modal ao clicar no fundo escuro, sem fechar por engano.
 *
 * O navegador dispara "click" no ancestral comum de onde o botao foi
 * pressionado e de onde foi solto. Com o antigo `onClick` + `target ===
 * currentTarget`, pressionar dentro de um campo (ex.: selecionando texto) e
 * soltar fora do painel fechava o formulario e perdia o que foi digitado
 * (bug relatado em 03/12 no cadastro de imovel e de solicitacao).
 *
 * Agora so fecha se o botao foi pressionado E solto no proprio fundo.
 * Uso: <div {...cliqueFora(onClose)} style={overlay}>...</div>
 */
export function cliqueFora(fechar: () => void) {
  return {
    onMouseDown: (e: MouseEvent<HTMLElement>) => {
      e.currentTarget.dataset.pressionouFora = e.target === e.currentTarget ? '1' : ''
    },
    onClick: (e: MouseEvent<HTMLElement>) => {
      const comecouFora = e.currentTarget.dataset.pressionouFora === '1'
      e.currentTarget.dataset.pressionouFora = ''
      if (comecouFora && e.target === e.currentTarget) fechar()
    },
  }
}
