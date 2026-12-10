import {
  DestroyRef,
  EnvironmentProviders,
  Injectable,
  inject,
  makeEnvironmentProviders,
  provideEnvironmentInitializer,
} from '@angular/core';
import {
  NavigationCancel,
  NavigationError,
  NavigationSkipped,
  ResolveEnd,
  Router,
  RouterStateSnapshot,
  TitleStrategy,
} from '@angular/router';
import { EvoSeo } from './evo-seo';
import { EVO_SEO_CONFIG, EvoSeoConfig, EvoSeoPage } from './seo.model';

/**
 * `TitleStrategy` que, além do título, aplica o SEO da página a cada
 * navegação. O router chama `updateTitle()` uma vez por navegação concluída,
 * no browser e no servidor — é o ponto certo para não haver corridas com o
 * título por omissão do Angular.
 *
 * Substitui a `DefaultTitleStrategy`. Um projecto com a sua própria
 * `TitleStrategy` deve estendê-la e chamar `EvoSeo.applyRoute()` lá dentro.
 */
@Injectable()
export class EvoSeoTitleStrategy extends TitleStrategy {
  private readonly seo = inject(EvoSeo);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    let rota = snapshot.root;
    let dados: EvoSeoPage = {};
    for (;;) {
      const seo = rota.data['seo'] as EvoSeoPage | undefined;
      if (seo) dados = { ...dados, ...seo };
      const filho = rota.firstChild;
      if (!filho) break;
      rota = filho;
    }
    this.seo.applyRoute(snapshot.url, this.buildTitle(snapshot), dados);
  }
}

/**
 * Activa o SEO por página.
 *
 * ```ts
 * import seoConfig from '../../seo.config.json';
 * provideEvoSeo(seoConfig)
 * ```
 *
 * O mesmo `seo.config.json` alimenta o CLI `evo-seo` (sitemap.xml,
 * robots.txt, tags por omissão no index.html), que o `ng add` liga ao
 * `prebuild`. Com `"indexable": false`, todas as páginas levam
 * `noindex,nofollow`.
 */
export function provideEvoSeo(config: EvoSeoConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: EVO_SEO_CONFIG, useValue: config },
    { provide: TitleStrategy, useClass: EvoSeoTitleStrategy },
    provideEnvironmentInitializer(seguirNavegacoes),
  ]);
}

/**
 * Diz ao `EvoSeo` quando começa a página nova: no `ResolveEnd` (depois dos
 * guards e resolvers, antes de os componentes serem criados). Os `set()` a
 * partir daí — incluindo no construtor da página — sobrevivem ao
 * `applyRoute()` do fim da navegação.
 */
function seguirNavegacoes(): void {
  const seo = inject(EvoSeo);
  const sub = inject(Router).events.subscribe((evento) => {
    if (evento instanceof ResolveEnd) seo.beginNavigation();
    else if (
      evento instanceof NavigationCancel ||
      evento instanceof NavigationError ||
      evento instanceof NavigationSkipped
    )
      seo.cancelNavigation();
  });
  inject(DestroyRef).onDestroy(() => sub.unsubscribe());
}
