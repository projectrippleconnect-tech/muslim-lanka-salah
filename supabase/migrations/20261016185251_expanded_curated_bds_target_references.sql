
insert into public.boycott_campaign_reference
(source_key,target_name,target_key,campaign_tier,citation_url,source_publication_date,reviewed_at,explanatory_note,status)
values
('bds_guide','Chevron','chevron','consumer_priority','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'The published BDS consumer-priority guide names Chevron and includes its Caltex and Texaco brands.','published'),
('bds_guide','Caltex','caltex','consumer_priority','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Caltex appears in the guide as a Chevron brand, not as a separate unrelated company campaign.','published'),
('bds_guide','Texaco','texaco','consumer_priority','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Texaco appears in the guide as a Chevron brand, not as a separate unrelated company campaign.','published'),
('bds_guide','Intel','intel','consumer_priority','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Intel is named in the published BDS consumer-priority section; this record is a dated campaign reference.','published'),
('bds_guide','Dell Technologies','dell','consumer_priority','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Dell Technologies is named in the published BDS consumer-priority section; this is not a product-level assessment.','published'),
('bds_guide','Siemens','siemens','consumer_priority','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Siemens is named in the published BDS consumer-priority section; verify the cited source for campaign scope.','published'),
('bds_guide','Hewlett Packard (HP)','hp','consumer_priority','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'The guide covers HP and refers to HP Inc. and HPE; this reference does not classify individual product SKUs.','published'),
('bds_guide','Hewlett Packard Enterprise (HPE)','hpe','consumer_priority','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'HPE is included within the guide section discussing Hewlett Packard companies; attribution follows that scope.','published'),
('bds_guide','Carrefour','carrefour','consumer_priority','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Carrefour is named in the published BDS consumer-priority section; the referenced campaign has specific claims.','published'),
('bds_guide','AXA','axa','consumer_priority','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'AXA is named in the published BDS consumer-priority section; this is a source-attributed campaign listing.','published'),
('bds_guide','Teva','teva','consumer_priority','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Teva Pharmaceutical Industries is identified in the BDS published guide as a consumer-priority target.','published'),
('bds_guide','Google','google','pressure','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Google is named as a pressure target, which is a different campaign tier from consumer-priority boycott targets.','published'),
('bds_guide','Amazon','amazon','pressure','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Amazon is named as a pressure target. The guide describes conditional boycotts among its potential pressure actions.','published'),
('bds_guide','Airbnb','airbnb','pressure','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Airbnb is included in the published BDS pressure-target section concerning settlement listings.','published'),
('bds_guide','Booking.com','booking-com','pressure','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Booking Holdings or Booking.com is identified in the published BDS pressure-target section.','published'),
('bds_guide','Expedia','expedia','pressure','https://www.bdsmovement.net/Guide-to-BDS-Boycott','2024-12-06',now(),'Expedia is identified in the published BDS pressure-target section concerning settlement listings.','published')
on conflict (source_key,target_key) do nothing;
