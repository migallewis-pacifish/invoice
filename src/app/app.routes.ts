import { Routes } from '@angular/router';
import { CreateClientComponent } from './components/create-client/create-client.component';
import { SignInComponent } from './pages/sign-in/sign-in.component';
import { ClientListComponent } from './pages/client-list/client-list.component';
import { RegisterWizardComponent } from './pages/register-wizard/register-wizard.component';
import { LandingComponent } from './pages/landing/landing.component';
import { authGuard } from './utils/authGuard';
import { companyGuard } from './utils/companyGuard';
import { ClientDetailComponent } from './pages/client-detail/client-detail.component';
import { MembershipPlanComponent } from './libraries/membership-plan/membership-plan.component';
import { PlaceholderPageComponent } from './pages/placeholder/placeholder-page.component';
import { TemplatesComponent } from './pages/templates/templates.component';
import { FinanceComponent } from './pages/finance/finance.component';
import { SettingsPageComponent } from './pages/settings/settings-page.component';
import { ProjectsComponent } from './pages/projects/projects.component';
import { CustomTagsComponent } from './pages/custom-tags/custom-tags.component';
import { SuppliersComponent } from './pages/suppliers/suppliers.component';
import { HelpComponent } from './pages/help/help.component';

const companyRoutes = [authGuard, companyGuard];

export const routes: Routes = [
  { path: 'login', component: SignInComponent },
  { path: 'register', component: RegisterWizardComponent, canActivate: [authGuard] },

  { path: '', component: LandingComponent, canActivate: companyRoutes },
  { path: 'company-details', component: PlaceholderPageComponent, canActivate: companyRoutes, data: { sectionName: 'Company Details' } },
  { path: 'clients/new', component: CreateClientComponent, canActivate: companyRoutes },
  { path: 'clients', component: ClientListComponent, canActivate: companyRoutes },
  { path: 'projects', component: ProjectsComponent, canActivate: companyRoutes },
  { path: 'custom-tags', component: CustomTagsComponent, canActivate: companyRoutes },
  { path: 'suppliers', component: SuppliersComponent, canActivate: companyRoutes },
  { path: 'templates', component: TemplatesComponent, canActivate: companyRoutes },
  { path: 'email-templates/designer/:templateId', redirectTo: 'templates' },
  { path: 'email-templates/designer', redirectTo: 'templates' },
  { path: 'template', redirectTo: 'templates' },
  { path: 'company-expenses', component: FinanceComponent, canActivate: companyRoutes },
  { path: 'bank-statements', component: PlaceholderPageComponent, canActivate: companyRoutes, data: { sectionName: 'Bank Statement Uploads' } },
  { path: 'settings', component: SettingsPageComponent, canActivate: companyRoutes },
  { path: 'help', component: HelpComponent, canActivate: companyRoutes },
  {
    path: 'company/:companyId/client/:clientId',
    component: ClientDetailComponent,
    canActivate: companyRoutes
  },
  {
    path: 'membership',
    component: MembershipPlanComponent,
    canActivate: companyRoutes
  },
  { path: '**', redirectTo: '' }
];
