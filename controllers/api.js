import express from "express";
const router = express.Router();
import prisma from "../prisma/db.js";

router.post("/resolve_contact", async (req, res) => {
    try {
        const { email, phone } = req.body;

        if (!email || !phone) {
            return res.status(400).json({ error: "Email and  phone number is required" });
        }

        const normalized_email = email.toLowerCase().trim(); // trim to remove spaces
        const normalized_phone = phone.replace(/\D/g, ''); // Remove non-digit characters


        //start transactions

        const resolve_contact = await prisma.$transaction(async (tx) => {
            const matching_contact = await tx.contact.findMany({
                where: {
                    OR: [
                        { email: normalized_email },
                        { phone: normalized_phone }
                    ]
                }
            })

            // no match , new contact
            if (matching_contact.length === 0) {
                const new_contact = await tx.contact.create({
                    data: {
                        email: normalized_email,
                        phone: normalized_phone,
                        linked_id: null,
                        link_precedence: "primary",
                    }
                })
                return [new_contact];

            }
            
            // it means there is atleast one match 
            else if (matching_contact.length > 0) {
                const primary_ids = new Set(); // this set contains primary ids of matching contact
                for (let contact of matching_contact) { // this loop is to find all primary contacts that are linked to the matching contacts
                    if (contact.link_precedence === "primary") {
                        primary_ids.add(contact.contact_id);
                    }
                    else { // if the contact is secondary, then add linked_id
                        primary_ids.add(contact.linked_id);
                    }
                }

                const primary_contact = await tx.contact.findMany({
                    where: {
                        contact_id: {
                            in: Array.from(primary_ids)
                        }
                    },
                    orderBy: {
                        created_at: "asc"
                    }
                })

                if (primary_contact.length === 0) {
                    // say no primary contact found
                    throw new Error(" primary contact missing");

                }


                if (primary_contact.length === 1) {
                    // what if same email and phone already exist in the primary contact, then we should not create a new secondary contact and just return the primary contact
                    const existing_contact = await tx.contact.findFirst({
                        where: {
                            email: normalized_email,
                            phone: normalized_phone,
                        }

                    })

                    if (existing_contact) {
                        return [existing_contact];
                    }
                    if (!existing_contact) {
                        const add_secondary = await tx.contact.create({
                            data: {
                                email: normalized_email,
                                phone: normalized_phone,
                                linked_id: primary_contact[0].contact_id,
                                link_precedence: "secondary"
                            }
                        })

                    }
                    const full_contact_list = await tx.contact.findMany({
                        where: {
                            OR: [
                                { contact_id: primary_contact[0].contact_id },
                                { linked_id: primary_contact[0].contact_id }
                            ]
                        },
                        orderBy: {
                            created_at: "asc"
                        }
                    })
                    return full_contact_list;


                }

                // if there are multiple primary contacts, we need to link them all to the oldest primary 
                //  and and make others secondary and also link the new contact to the oldest primary contact as secondary

                if (primary_contact.length > 1) {
                    //If the same email+phone already exists, then we should not create a new secondary contact and just return the primary contact and its secondaries
                    const alreadyExists = matching_contact.some(
                        c => c.email === normalized_email && c.phone === normalized_phone
                    );

                    if (!alreadyExists) {
                        await tx.contact.create({
                            data: {
                                email: normalized_email,
                                phone: normalized_phone,
                                linked_id: primary_contact[0].contact_id,
                                link_precedence: "secondary"
                            }
                        });
                    }


                    // convert other primary contacts to secondary and link them to the oldest primary contact
                    const update_other_primary_to_secondary = await tx.contact.updateMany({
                        where: {
                            contact_id: {
                                in: primary_contact.slice(1).map(contact => contact.contact_id)
                            }
                        },
                        data: {
                            link_precedence: "secondary",
                            linked_id: primary_contact[0].contact_id     // [0] because we want to keep the earliest created contact as primary and update the rest to secondary
                        }
                    })

                    // convert childern to older primary to also new primary so that all nodes are linked to the same new primary contact
                    const other_primary_ids = primary_contact.slice(1).map(contact => contact.contact_id);
                    const update_children_of_other_primary_to_new_primary = await tx.contact.updateMany({
                        where: {
                            linked_id: {
                                in: other_primary_ids
                            }
                        },
                        data: {
                            linked_id: primary_contact[0].contact_id
                        }
                    })

                    const final_primary_ids = primary_contact[0].contact_id;
                    const full_contact_list = await tx.contact.findMany({
                        where: {
                            OR: [
                                { contact_id: final_primary_ids },
                                { linked_id: final_primary_ids }
                            ]
                        },
                        orderBy: {
                            created_at: "asc"
                        }
                    })
                    return full_contact_list;
                }
            }


        });
        const primary = resolve_contact.find(contact => contact.link_precedence === "primary");
        const secondary = resolve_contact.filter(contact => contact.link_precedence === "secondary");
        const response = {
            primaryContactId: primary.contact_id,
            emails: [...new Set(resolve_contact.map(c => c.email).filter(Boolean))],  // filter(Boolean) is used to remove null or undefined values
            phoneNumbers: [...new Set(resolve_contact.map(c => c.phone).filter(Boolean))],


            secondaryContactIds: secondary.map(contact => contact.contact_id)
        }
        return res.status(200).json({ contact: response });


    } catch (error) {
        return res.status(500).json({ error: error.message });
    }


});

export default router;